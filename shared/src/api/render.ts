/**
 * From what the engine holds (level files, the learner's progress) to what the contract sends.
 * Pure functions with no zod in them. The engine and the mock engine both answer through these,
 * so "what the browser may see of a level" is decided in one place and tested once.
 */
import { stationOf } from "../level/route.js";
import type { CastMember, Chapter, Level } from "../level/schema.js";
import { renderDeep, type TemplateContext } from "../level/template.js";
import {
  ACTIONS_WITH_DETAIL,
  IDEAL_AFTER_ATTEMPTS,
  type LevelStatus,
  type VerdictKind,
} from "./constants.js";
import type { DockerEvent } from "./events.js";
import type { BrainstormGuess, LevelView, QuizView } from "./level-view.js";
import type { ChecklistLine, GameState, ImpactRow, LevelSummary, Player } from "./state.js";

/** What the engine remembers about one level. A level nobody has opened has no entry. */
export interface LevelProgress {
  /** Its setup has run at least once. */
  readonly started: boolean;
  /** It has had a Right verdict. */
  readonly passed: boolean;
  /** How many times Check my work was pressed. */
  readonly attempts: number;
  readonly hintsRevealed: number;
  readonly guess: BrainstormGuess | null;
  readonly lastVerdict: VerdictKind | null;
}

export const NO_PROGRESS: LevelProgress = {
  started: false,
  passed: false,
  attempts: 0,
  hintsRevealed: 0,
  guess: null,
  lastVerdict: null,
};

/** The ideal answer opens after a pass or the third attempt (P0-07 spec, `GET .../ideal`). */
export function isIdealUnlocked(progress: Pick<LevelProgress, "passed" | "attempts">): boolean {
  return progress.passed || progress.attempts >= IDEAL_AFTER_ATTEMPTS;
}

/**
 * The status of every level, by id. Levels open in order: a level is `locked` until every level
 * before it in play order is passed. `levels` must be in play order.
 */
export function levelStatuses(
  levels: readonly Pick<Level, "id">[],
  progress: Readonly<Record<string, LevelProgress | undefined>>,
): Record<string, LevelStatus> {
  const statuses: Record<string, LevelStatus> = {};
  let open = true;
  for (const level of levels) {
    const mine = progress[level.id] ?? NO_PROGRESS;
    if (mine.passed) {
      statuses[level.id] = "passed";
    } else if (open) {
      statuses[level.id] = mine.started ? "started" : "open";
      open = false;
    } else {
      statuses[level.id] = "locked";
    }
  }
  return statuses;
}

export interface GameProgress {
  readonly player: Player;
  readonly levels: Readonly<Record<string, LevelProgress | undefined>>;
  readonly checklist: readonly ChecklistLine[];
  readonly impact: readonly ImpactRow[];
}

/** `GET /api/state`. `chapters` in route order and `levels` in play order, as the loader gives them. */
export function toGameState(
  chapters: readonly Chapter[],
  levels: readonly Level[],
  progress: GameProgress,
): GameState {
  const statuses = levelStatuses(levels, progress.levels);
  const summary = (level: Level): LevelSummary => {
    const mine = progress.levels[level.id] ?? NO_PROGRESS;
    return {
      id: level.id,
      title: level.title,
      mode: level.mode,
      daemon: level.daemon,
      status: statuses[level.id] ?? "locked",
      attempts: mine.attempts,
      hintsUsed: mine.hintsRevealed,
      lastVerdict: mine.lastVerdict,
    };
  };
  const next = levels.find((level) => {
    const status = statuses[level.id];
    return status === "open" || status === "started";
  });
  return {
    player: { ...progress.player },
    chapters: chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      station: chapter.station,
      premise: chapter.premise,
      levels: levels.filter((level) => level.chapter === chapter.id).map(summary),
    })),
    nextLevel: next?.id ?? null,
    checklist: progress.checklist.map((line) => ({ ...line })),
    checklistTotal: levels.filter((level) => level.checklist !== undefined).length,
    impact: progress.impact.map((row) => ({ ...row })),
  };
}

function quizView(quiz: {
  readonly id: string;
  readonly question: string;
  readonly select: "one" | "many";
  readonly options: readonly { readonly id: string; readonly label: string }[];
  readonly reason?: { readonly min_chars: number } | undefined;
}): QuizView {
  return {
    id: quiz.id,
    question: quiz.question,
    select: quiz.select,
    // Only the id and the label: an option's `correct`, `fail`, `antipattern` and `missed` are
    // the answer key.
    options: quiz.options.map((option) => ({ id: option.id, label: option.label })),
    reason: quiz.reason === undefined ? null : { min_chars: quiz.reason.min_chars },
  };
}

/** The files under `workspace/` that the level's checks read, in the order the level names them. */
function watchedFiles(level: Level): string[] {
  const files: string[] = [];
  for (const entry of level.verify) {
    if (entry.type === "file") files.push(entry.path);
    if (entry.type === "build") files.push(`${entry.context}/${entry.dockerfile}`);
  }
  return [...new Set(files)];
}

export interface LevelViewInput {
  readonly level: Level;
  /** For the names beside the chat messages. */
  readonly cast: readonly CastMember[];
  /** The values for `{{player.name}}`, `{{plant.<key>}}` and `{{port.<n>}}`. */
  readonly context: TemplateContext;
  readonly status: LevelStatus;
  readonly progress: LevelProgress;
}

/**
 * `GET /api/levels/:id`: the level as the browser may see it, templates filled in.
 *
 * Throws `TemplateError` if text the learner sees uses a variable the context has no value for.
 * A level whose chat or task shows a planted value can therefore be viewed only once its plants
 * exist; the engine must not pass made-up ones.
 */
export function toLevelView(input: LevelViewInput): LevelView {
  const { level, cast, context, status, progress } = input;
  const nameOf = (id: string) => cast.find((member) => member.id === id)?.name ?? id;
  const ports = (level.needs.ports ?? []).map((port) => context.port[String(port)] ?? port);
  const shown = Math.min(Math.max(progress.hintsRevealed, 0), level.hints.length);

  // Everything in here comes from the level file, so every string may hold a template.
  const fromFile = renderDeep(
    {
      chat: {
        channel: level.chat.channel,
        date: level.chat.date,
        messages: level.chat.messages.map((message) => ({
          at: message.at,
          from: message.from,
          name: nameOf(message.from),
          text: message.text,
        })),
      },
      exists: level.exists ?? null,
      brainstorm:
        level.brainstorm === undefined
          ? null
          : {
              prompt: level.brainstorm.prompt,
              // Without `is_reasonable`: a guess is never marked.
              options: level.brainstorm.options.map(({ id, label }) => ({ id, label })),
            },
      teach: level.teach ?? null,
      docs: level.docs === undefined ? null : { url: level.docs.url, title: level.docs.title },
      task: level.task,
      flags: level.verify.flatMap((entry) =>
        entry.type === "flag" ? [{ id: entry.id, prompt: entry.prompt }] : [],
      ),
      quizzes: level.verify.flatMap((entry) => (entry.type === "quiz" ? [quizView(entry)] : [])),
      files: watchedFiles(level),
      revealed: level.hints.slice(0, shown),
      interview:
        level.interview === undefined
          ? null
          : {
              minutes: level.interview.minutes,
              hint_cost: level.interview.hint_cost,
              questions: level.interview.questions.map(quizView),
            },
      impact:
        level.impact === undefined || level.impact === null
          ? null
          : { metric: level.impact.metric, label: level.impact.label },
    },
    context,
  );

  return {
    id: level.id,
    chapter: level.chapter,
    station: stationOf(level.chapter) ?? level.chapter,
    title: level.title,
    mode: level.mode,
    daemon: level.daemon,
    needs: { images: [...level.needs.images], memory_mb: level.needs.memory_mb, ports },
    show_me: level.show_me,
    chat: fromFile.chat,
    exists: fromFile.exists,
    // The guess is the learner's own text. It is attached after the templates are filled in,
    // so a learner who types `{{plant.x}}` as their reason gets those characters back.
    brainstorm:
      fromFile.brainstorm === null
        ? null
        : { ...fromFile.brainstorm, guess: progress.guess === null ? null : { ...progress.guess } },
    teach: fromFile.teach,
    docs: fromFile.docs,
    task: fromFile.task,
    inputs: { flags: fromFile.flags, quizzes: fromFile.quizzes, files: fromFile.files },
    hints: { revealed: fromFile.revealed, remaining: level.hints.length - shown },
    interview: fromFile.interview,
    impact: fromFile.impact,
    status,
    attempts: progress.attempts,
    lastVerdict: progress.lastVerdict,
    idealUnlocked: isIdealUnlocked(progress),
  };
}

/**
 * The action of an event the way `docker events` prints it: `die`, `health_status: healthy`.
 * A level's `event` check is written in that form, and so is the page's event list.
 */
export function dockerActionText(event: Pick<DockerEvent, "action" | "detail">): string {
  const takesDetail = ACTIONS_WITH_DETAIL.some((action) => action === event.action);
  return takesDetail && event.detail !== undefined
    ? `${event.action}: ${event.detail}`
    : event.action;
}
