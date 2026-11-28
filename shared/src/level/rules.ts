/**
 * The rules a schema cannot state, because they connect one part of a level to another part, to
 * the file's own name, or to the cast: a template must name a value that setup plants, an image
 * that setup runs must be one the level asked for, every antipattern needs its solution.
 *
 * These run only on a file that already fits its schema, so they can trust the types.
 */
import type { Finding } from "./issues.js";
import { isLocalImage, parseMemory, parsePortMapping, parseTarget } from "./names.js";
import { stationOf } from "./route.js";
import type { RunSpec } from "./run-spec.js";
import type { Question } from "./quiz.js";
import type { Chapter, Level } from "./schema.js";
import { templateProblem, templateUses, type KnownVariables } from "./template.js";
import type { Verifier } from "./verify.js";
import type { PathStep } from "./yaml.js";

export interface LevelContext {
  /** What the id must be: the chapter id, a dash, and the file name without `.yaml`. */
  readonly expectedId: string;
  /** The chapter of the folder the file is in. */
  readonly chapter: string;
  /** The ids in the cast file; undefined when the cast file itself could not be read. */
  readonly cast: readonly string[] | undefined;
}

type Report = (path: readonly PathStep[], message: string, offset?: number) => void;

// Characters that are drawn as an emoji by default, the selector that turns a plain symbol into
// one, and flag letters. A plain tick or arrow in a line of command output is not an emoji.
const EMOJI = /\p{Emoji_Presentation}|️|[\u{1F1E6}-\u{1F1FF}]/u;
// docs/fiction.md, section 7, rule 2: Roman script only.
const OTHER_SCRIPT = /\p{Script=Devanagari}|\p{Script=Gurmukhi}|\p{Script=Arabic}/u;

function eachString(
  value: unknown,
  path: readonly PathStep[],
  visit: (path: readonly PathStep[], text: string) => void,
): void {
  if (typeof value === "string") visit(path, value);
  else if (Array.isArray(value)) {
    value.forEach((item, index) => eachString(item, [...path, index], visit));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) eachString(inner, [...path, key], visit);
  }
}

/** No emoji and no script but Roman, anywhere in a file a learner may be shown. */
function checkText(raw: unknown, report: Report): void {
  eachString(raw, [], (path, text) => {
    const emoji = EMOJI.exec(text);
    if (emoji) report(path, "holds an emoji; learner-facing text has none", emoji.index);
    const script = OTHER_SCRIPT.exec(text);
    if (script) {
      report(path, "holds Devanagari or another script; write Roman script only", script.index);
    }
  });
}

function duplicates<T>(items: readonly T[]): number[] {
  const seen = new Set<T>();
  const repeated: number[] = [];
  items.forEach((item, index) => {
    if (seen.has(item)) repeated.push(index);
    seen.add(item);
  });
  return repeated;
}

function checkIdentity(level: Level, context: LevelContext, report: Report): void {
  if (level.id !== context.expectedId) {
    report(
      ["id"],
      `"${level.id}" does not match its file; this file's id is "${context.expectedId}" (the chapter id, then the file name)`,
    );
  }
  if (level.chapter !== context.chapter) {
    report(
      ["chapter"],
      `"${level.chapter}" is not the chapter of this folder (${context.chapter})`,
    );
  }
}

function checkBeats(level: Level, report: Report): void {
  if (level.mode === "interview") {
    if (!level.interview) {
      report([], 'missing "interview": an interview level sets minutes, hint_cost and questions');
    }
  } else {
    for (const key of ["brainstorm", "teach"] as const) {
      if (level[key] === undefined) {
        report([], `missing "${key}": required unless the mode is interview`);
      }
    }
    if (level.interview) report(["interview"], "belongs to an interview level; this one is not");
  }
  if (level.teach !== undefined && !level.docs) {
    report([], 'missing "docs": a level that teaches links one official page');
  }
  if (level.teach === undefined && level.docs) {
    report(["docs"], 'comes with "teach", and this level has none');
  }
  if (level.mode === "decision" && !level.verify.some((entry) => entry.type === "quiz")) {
    report(["verify"], "a decision level is graded by a quiz verifier; this one has none");
  }
}

function checkNeeds(level: Level, report: Report): void {
  for (const index of duplicates(level.needs.images)) {
    report(["needs", "images", index], `"${level.needs.images[index]}" is listed twice`);
  }
  for (const index of duplicates(level.needs.ports ?? [])) {
    report(["needs", "ports", index], `port ${level.needs.ports?.[index]} is listed twice`);
  }
}

function checkChat(level: Level, context: LevelContext, report: Report): void {
  let previous = "";
  const cast = context.cast;
  level.chat.messages.forEach((message, index) => {
    const path = ["chat", "messages", index];
    if (cast && !cast.includes(message.from)) {
      const learner =
        /^(player|learner|you|intern)$/i.test(message.from) || message.from.includes("{{");
      report(
        [...path, "from"],
        learner
          ? "the learner never speaks; colleagues address {{player.name}} in their own messages"
          : `"${message.from}" is not in the cast; the ids are: ${cast.join(", ")}`,
      );
    }
    if (message.at < previous) {
      report([...path, "at"], `${message.at} is earlier than the message before it (${previous})`);
    }
    previous = message.at;
  });
}

/** A container the engine starts must use an image and ports the level has asked for. */
function checkRunSpec(level: Level, spec: RunSpec, path: readonly PathStep[], report: Report) {
  if (!isLocalImage(spec.image) && !level.needs.images.includes(spec.image)) {
    report(
      [...path, "image"],
      `"${spec.image}" is not in needs.images, so the game would not pull it before the level starts`,
    );
  }
  (spec.ports ?? []).forEach((text, index) => {
    const host = parsePortMapping(text)?.host;
    if (host !== undefined && !(level.needs.ports ?? []).includes(host)) {
      report([...path, "ports", index], `host port ${host} is not in needs.ports`);
    }
  });
}

function checkSetup(level: Level, report: Report): void {
  const created = new Map<string, number>();
  const running = new Map<string, number>();
  let peak = 0;
  level.setup.forEach((action, index) => {
    const at = (...rest: PathStep[]): PathStep[] => ["setup", index, ...rest];
    const create = (kind: string, name: string, key: string) => {
      const id = `${kind}/${name}`;
      if (created.has(id)) {
        report(at(key, "name"), `"${name}" is already made by setup[${created.get(id)}]`);
      }
      created.set(id, index);
    };
    if ("pull" in action && !level.needs.images.includes(action.pull)) {
      report(at("pull"), `"${action.pull}" is not in needs.images`);
    }
    if ("run" in action) {
      create("container", action.run.name, "run");
      checkRunSpec(level, action.run, at("run"), report);
      running.set(action.run.name, parseMemory(action.run.memory) ?? 0);
      peak = Math.max(
        peak,
        [...running.values()].reduce((sum, mb) => sum + mb, 0),
      );
    }
    if ("network_create" in action) create("network", action.network_create.name, "network_create");
    if ("volume_create" in action) create("volume", action.volume_create.name, "volume_create");
    if ("remove" in action) {
      for (const item of action.remove) {
        const gone = parseTarget(item);
        if (gone?.kind === "container") running.delete(gone.name);
        if (gone) created.delete(`${gone.kind}/${gone.name}`);
      }
    }
    if ("plant" in action) {
      const first = level.setup.findIndex(
        (other) => "plant" in other && other.plant.key === action.plant.key,
      );
      if (first !== index) {
        report(at("plant", "key"), `"${action.plant.key}" is already planted by setup[${first}]`);
      }
    }
  });
  if (peak > level.needs.memory_mb) {
    report(
      ["needs", "memory_mb"],
      `setup alone runs containers with ${peak} MB of limits, more than memory_mb (${level.needs.memory_mb})`,
    );
  }
}

function checkQuiz(level: Level, quiz: Question, path: readonly PathStep[], report: Report): void {
  quiz.options.forEach((option, index) => {
    const id = option.antipattern;
    if (id !== undefined && !level.antipatterns.some((item) => item.id === id)) {
      report(
        [...path, "options", index, "antipattern"],
        `"${id}" is not an antipattern of this level`,
      );
    }
  });
}

function checkVerify(level: Level, report: Report): void {
  const answerIds: { id: string; path: PathStep[] }[] = [];
  const visit = (entry: Verifier, path: PathStep[]) => {
    if (entry.type === "flag" || entry.type === "quiz") {
      answerIds.push({ id: entry.id, path: [...path, "id"] });
    }
    if (entry.type === "quiz") checkQuiz(level, entry, path, report);
    if (entry.type === "drill" && entry.start) {
      checkRunSpec(level, entry.start, [...path, "start"], report);
    }
  };
  level.verify.forEach((entry, index) => visit(entry, ["verify", index]));
  (level.interview?.questions ?? []).forEach((question, index) => {
    const path = ["interview", "questions", index];
    answerIds.push({ id: question.id, path: [...path, "id"] });
    checkQuiz(level, question, path, report);
  });
  for (const index of duplicates(answerIds.map((item) => item.id))) {
    const repeated = answerIds[index];
    if (repeated) {
      report(repeated.path, `"${repeated.id}" is used twice; answers are sent to the engine by id`);
    }
  }
}

function checkAntipatterns(level: Level, report: Report): void {
  const ids = level.antipatterns.map((item) => item.id);
  for (const index of duplicates(ids)) {
    report(["antipatterns", index, "id"], `duplicate antipattern id "${ids[index]}"`);
  }
  const chosen = new Set(
    [...level.verify, ...(level.interview?.questions ?? [])].flatMap((entry) =>
      "options" in entry ? entry.options.map((option) => option.antipattern) : [],
    ),
  );
  level.antipatterns.forEach((item, index) => {
    const path = ["antipatterns", index];
    if (!item.verify && !chosen.has(item.id)) {
      report(
        path,
        `"${item.id}" can never fire: give it "verify", or point a quiz option at it with antipattern: ${item.id}`,
      );
    }
    if (item.proof?.start)
      checkRunSpec(level, item.proof.start, [...path, "proof", "start"], report);
  });
  const solved = Object.keys(level.solutions.works_but_wrong);
  for (const id of new Set(ids)) {
    if (!solved.includes(id)) {
      report(
        ["solutions", "works_but_wrong"],
        `no solution for antipattern "${id}"; every antipattern has exactly one`,
      );
    }
  }
  for (const id of solved) {
    if (!ids.includes(id)) {
      report(["solutions", "works_but_wrong", id], `"${id}" is not an antipattern of this level`);
    }
  }
}

/** Every path a level's solutions name, with where it is written. */
export function solutionPaths(level: Level): { path: PathStep[]; file: string }[] {
  return [
    { path: ["solutions", "right"], file: level.solutions.right },
    ...level.solutions.wrong.map((file, index) => ({ path: ["solutions", "wrong", index], file })),
    ...Object.entries(level.solutions.works_but_wrong).map(([id, file]) => ({
      path: ["solutions", "works_but_wrong", id],
      file,
    })),
  ];
}

function checkSolutions(level: Level, context: LevelContext, report: Report): void {
  const home = `solutions/${context.expectedId}/`;
  const all = solutionPaths(level);
  all.forEach((item) => {
    if (!item.file.startsWith(home)) report(item.path, `"${item.file}" must be under ${home}`);
  });
  for (const index of duplicates(all.map((item) => item.file))) {
    const repeated = all[index];
    if (repeated) report(repeated.path, `"${repeated.file}" is used for two solutions`);
  }
}

function checkTemplates(level: Level, raw: unknown, report: Report): void {
  const plantedAt = new Map<string, number>();
  level.setup.forEach((action, index) => {
    if ("plant" in action && !plantedAt.has(action.plant.key)) {
      plantedAt.set(action.plant.key, index);
    }
  });
  const known: KnownVariables = {
    plants: [...plantedAt.keys()],
    ports: level.needs.ports ?? [],
  };
  eachString(raw, [], (path, text) => {
    for (const use of templateUses(text)) {
      const problem = templateProblem(use.name, known);
      if (problem !== null) {
        report(path, problem, use.index);
        continue;
      }
      // Setup runs top to bottom, so an action can only use what an earlier one planted.
      const planted = plantedAt.get(use.name.replace(/^plant\./, ""));
      const step = path[1];
      if (use.name.startsWith("plant.") && path[0] === "setup" && typeof step === "number") {
        if (planted !== undefined && planted >= step) {
          report(path, `{{${use.name}}} is used before setup[${planted}] plants it`, use.index);
        }
      }
    }
  });
}

/** Everything about one level that its schema could not check. */
export function levelFindings(level: Level, raw: unknown, context: LevelContext): Finding[] {
  const findings: Finding[] = [];
  const report: Report = (path, message, offset) => {
    findings.push(offset === undefined ? { path, message } : { path, message, hint: { offset } });
  };
  checkIdentity(level, context, report);
  checkBeats(level, report);
  checkNeeds(level, report);
  checkChat(level, context, report);
  checkSetup(level, report);
  checkVerify(level, report);
  checkAntipatterns(level, report);
  checkSolutions(level, context, report);
  checkTemplates(level, raw, report);
  checkText(raw, report);
  return findings;
}

/** Everything about one chapter file that its schema could not check. */
export function chapterFindings(chapter: Chapter, raw: unknown, folderChapter: string): Finding[] {
  const findings: Finding[] = [];
  const report: Report = (path, message, offset) => {
    findings.push(offset === undefined ? { path, message } : { path, message, hint: { offset } });
  };
  if (chapter.id !== folderChapter) {
    report(["id"], `"${chapter.id}" does not match its folder, which is chapter ${folderChapter}`);
  }
  const station = stationOf(chapter.id);
  if (station !== undefined && chapter.station !== station) {
    report(
      ["station"],
      `"${chapter.station}" is not the station of ${chapter.id}; docs/fiction.md says "${station}"`,
    );
  }
  chapter.levels.forEach((id, index) => {
    if (!id.startsWith(`${chapter.id}-`)) {
      report(["levels", index], `"${id}" does not belong to chapter ${chapter.id}`);
    }
  });
  for (const index of duplicates(chapter.levels)) {
    report(["levels", index], `"${chapter.levels[index]}" is listed twice`);
  }
  eachString(raw, [], (path, text) => {
    for (const use of templateUses(text)) {
      const problem = templateProblem(use.name, { plants: [], ports: [] });
      if (problem !== null) report(path, problem, use.index);
    }
  });
  checkText(raw, report);
  return findings;
}
