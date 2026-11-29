/**
 * The mock engine's memory: who the player is and where they stand in each level. It answers
 * what the real engine answers, from the level files and a few counters, and judges nothing.
 * Everything is lost when the process stops.
 */
import {
  type ApiErrorCode,
  type BrainstormGuess,
  type ChecklistLine,
  type GameState,
  type Ideal,
  type ImpactRow,
  isIdealUnlocked,
  type Level,
  type LevelSet,
  levelStatuses,
  type LevelProgress,
  type LevelStatus,
  type LevelView,
  NO_PROGRESS,
  renderTemplate,
  type ResetPlan,
  type SetupAction,
  type StartResult,
  type TemplateContext,
  toGameState,
  toLevelView,
  type Verdict,
} from "@dnr/shared";

import { kindsFor, mockVerdict } from "./verdict.js";

/** A refusal the route layer turns into `{ error: { code, message } }` with the code's status. */
export class ApiFailure extends Error {
  override readonly name = "ApiFailure";
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

interface MutableProgress {
  started: boolean;
  passed: boolean;
  attempts: number;
  hintsRevealed: number;
  guess: BrainstormGuess | null;
  lastVerdict: LevelProgress["lastVerdict"];
  /** How many times the level was started, to tell a first start from a later one. */
  starts: number;
  /** Events the mock has sent since the level was first started. */
  yardEvents: number;
}

/** One plain line for each setup action, as a start reports it. A planted value is never said. */
function summaryOf(action: SetupAction): StartResult["steps"][number] {
  if ("pull" in action) return { action: "pull", summary: `pulled ${action.pull}` };
  if ("run" in action) {
    return { action: "run", summary: `started ${action.run.name} from ${action.run.image}` };
  }
  if ("network_create" in action) {
    const { name } = action.network_create;
    return { action: "network_create", summary: `created the network ${name}` };
  }
  if ("volume_create" in action) {
    const { name } = action.volume_create;
    return { action: "volume_create", summary: `created the volume ${name}` };
  }
  if ("exec" in action) {
    return { action: "exec", summary: `ran a command in ${action.exec.container}` };
  }
  if ("write_file" in action) {
    return { action: "write_file", summary: `wrote ${action.write_file.path}` };
  }
  if ("copy_to_workspace" in action) {
    const { from, to } = action.copy_to_workspace;
    return { action: "copy_to_workspace", summary: `copied ${from} to ${to}` };
  }
  if ("compose_up" in action) {
    const { project } = action.compose_up;
    return { action: "compose_up", summary: `brought up the Compose project ${project}` };
  }
  if ("remove" in action) {
    return { action: "remove", summary: `removed ${action.remove.join(", ")}` };
  }
  if ("wait" in action) {
    return { action: "wait", summary: `waited for ${action.wait.container}` };
  }
  return { action: "plant", summary: `planted a value (${action.plant.kind})` };
}

/** The files a level's setup puts in the workspace. */
function filesOf(level: Level): string[] {
  return level.setup.flatMap((action) => {
    if ("write_file" in action) return [action.write_file.path];
    if ("copy_to_workspace" in action) return [action.copy_to_workspace.to];
    return [];
  });
}

export interface MockGame {
  /** How many levels were loaded. */
  readonly levelCount: number;
  state(): GameState;
  setName(name: string): GameState;
  view(id: string): LevelView;
  start(id: string): StartResult;
  brainstorm(id: string, option: string, reason: string | undefined): LevelView;
  hint(id: string): LevelView;
  verify(id: string): Verdict;
  reset(id: string, confirm: boolean): ResetPlan;
  ideal(id: string): Ideal;
  /** The images a start of this level would pull, for the `pull` messages. */
  imagesOf(id: string): readonly string[];
  /** Called for each event the mock sends, so a check can tell whether the yard saw anything. */
  sawYardEvent(): void;
  /** Back to a new game. */
  forgetEverything(): void;
}

export function createGame(set: LevelSet, now: () => string): MockGame {
  let player: GameState["player"] = { id: "player-mock", name: null };
  let progress = new Map<string, MutableProgress>();
  let checklist: ChecklistLine[] = [];
  let impact: ImpactRow[] = [];

  const frozen = (): Record<string, LevelProgress> => Object.fromEntries(progress);
  const statusOf = (id: string): LevelStatus => levelStatuses(set.levels, frozen())[id] ?? "locked";

  /** The level, or the two refusals every level route shares. */
  function open(id: string): Level {
    const level = set.byId[id];
    if (level === undefined) {
      throw new ApiFailure("not_found", `There is no level with the id ${id}.`);
    }
    if (statusOf(id) === "locked") {
      throw new ApiFailure("level_locked", "This level opens when the one before it is passed.");
    }
    return level;
  }

  function mine(id: string): MutableProgress {
    let entry = progress.get(id);
    if (entry === undefined) {
      entry = { ...NO_PROGRESS, starts: 0, yardEvents: 0 };
      progress.set(id, entry);
    }
    return entry;
  }

  function started(id: string): Level {
    const level = open(id);
    if (progress.get(id)?.started !== true) {
      throw new ApiFailure("level_not_started", "Start the level first: its setup has not run.");
    }
    return level;
  }

  /** Stand-ins for what the real engine plants and maps: enough to fill every template. */
  function contextFor(level: Level): TemplateContext {
    const plant: Record<string, string> = {};
    for (const action of level.setup) {
      if ("plant" in action) plant[action.plant.key] = `MOCK-${action.plant.key.toUpperCase()}`;
    }
    const port: Record<string, number> = {};
    for (const number of level.needs.ports ?? []) port[String(number)] = number;
    return { player: { id: player.id, name: player.name ?? "Learner" }, plant, port };
  }

  function view(id: string): LevelView {
    const level = open(id);
    return toLevelView({
      level,
      cast: set.cast,
      context: contextFor(level),
      status: statusOf(id),
      progress: progress.get(id) ?? NO_PROGRESS,
    });
  }

  return {
    levelCount: set.levels.length,

    state: () =>
      toGameState(set.chapters, set.levels, { player, levels: frozen(), checklist, impact }),

    setName(name) {
      if (player.name !== null) {
        throw new ApiFailure("name_already_set", `The name is already set: ${player.name}.`);
      }
      player = { ...player, name };
      return this.state();
    },

    view,

    start(id) {
      const level = open(id);
      const entry = mine(id);
      const first = entry.starts === 0;
      entry.started = true;
      entry.starts += 1;
      const files = filesOf(level);
      return {
        level: id,
        images: first
          ? { pulled: [...level.needs.images], present: [] }
          : { pulled: [], present: [...level.needs.images] },
        steps: level.setup.map(summaryOf),
        // A second start finds the files of the first and leaves them alone: they may have
        // been edited since, and a learner's file is never overwritten.
        files: first ? { written: files, kept: [] } : { written: [], kept: files },
      };
    },

    brainstorm(id, option, reason) {
      const level = open(id);
      if (level.brainstorm === undefined) {
        throw new ApiFailure("bad_request", "This level has no brainstorm.");
      }
      if (!level.brainstorm.options.some((candidate) => candidate.id === option)) {
        throw new ApiFailure("bad_request", `"${option}" is not one of the options.`);
      }
      const entry = mine(id);
      if (entry.guess !== null) {
        throw new ApiFailure("brainstorm_locked", "A locked guess cannot be changed.");
      }
      const trimmed = reason?.trim() ?? "";
      entry.guess = { option, reason: trimmed === "" ? null : trimmed, at: now() };
      return view(id);
    },

    hint(id) {
      const level = started(id);
      const entry = mine(id);
      if (entry.hintsRevealed >= level.hints.length) {
        throw new ApiFailure("no_hints_left", "Every hint of this level is already shown.");
      }
      entry.hintsRevealed += 1;
      return view(id);
    },

    verify(id) {
      const level = started(id);
      const entry = mine(id);
      const kinds = kindsFor(level);
      const kind = kinds[entry.attempts % kinds.length] ?? "wrong";
      entry.attempts += 1;
      entry.lastVerdict = kind;
      const firstPass = kind === "right" && !entry.passed;
      if (kind === "right") entry.passed = true;
      const verdict = mockVerdict({
        level,
        kind,
        attempt: entry.attempts,
        at: now(),
        context: contextFor(level),
        yardEvents: entry.yardEvents,
        firstPass,
        idealUnlocked: isIdealUnlocked(entry),
      });
      if (verdict.earned.checklist !== null) checklist = [...checklist, verdict.earned.checklist];
      if (verdict.earned.impact !== null) impact = [...impact, verdict.earned.impact];
      return verdict;
    },

    reset(id, confirm) {
      const level = started(id);
      return {
        level: id,
        done: confirm,
        remove: level.setup.flatMap((action): ResetPlan["remove"] => {
          if ("run" in action) return [{ kind: "container", name: action.run.name }];
          if ("network_create" in action) {
            return [{ kind: "network", name: action.network_create.name }];
          }
          if ("volume_create" in action) {
            return [{ kind: "volume", name: action.volume_create.name }];
          }
          return [];
        }),
        restore: filesOf(level).map((path) => ({ path, keptAs: `${path}.before-${id}` })),
      };
    },

    ideal(id) {
      const level = open(id);
      if (!isIdealUnlocked(progress.get(id) ?? NO_PROGRESS)) {
        throw new ApiFailure(
          "ideal_locked",
          "The ideal answer opens after a Right verdict or your third attempt.",
        );
      }
      return {
        level: id,
        markdown: renderTemplate(level.ideal, contextFor(level)),
        files: (level.ideal_files ?? []).map((file) => ({ ...file, yours: null })),
      };
    },

    imagesOf: (id) => set.byId[id]?.needs.images ?? [],

    sawYardEvent() {
      for (const entry of progress.values()) if (entry.started) entry.yardEvents += 1;
    },

    forgetEverything() {
      player = { id: "player-mock", name: null };
      progress = new Map();
      checklist = [];
      impact = [];
    },
  };
}
