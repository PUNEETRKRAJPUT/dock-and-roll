/**
 * Makes the recorded fixtures of `shared/src/api/fixtures/recorded.ts` from the example levels,
 * with the real loader and the real `toLevelView`, and writes them out as TypeScript.
 *
 * It imports the loader and the renderers by their own files, not through the package's index,
 * so it still runs when recorded.ts is missing or stale.
 */
import { join } from "node:path";

import { NO_PROGRESS, toGameState, toLevelView, type GameProgress } from "../../src/api/render.js";
import { FIXTURE_T0, stamp } from "../../src/api/fixtures/build.js";
import type { Ideal } from "../../src/api/ideal.js";
import type { LevelView } from "../../src/api/level-view.js";
import type { GameState } from "../../src/api/state.js";
import { loadLevelsOrThrow, type LevelSet } from "../../src/level/load.js";
import type { Level } from "../../src/level/schema.js";
import type { TemplateContext } from "../../src/level/template.js";

export const REPO = join(import.meta.dirname, "..", "..", "..");
export const EXAMPLES = join(REPO, "levels", "_examples");
export const RECORDED_FILE = join(REPO, "shared", "src", "api", "fixtures", "recorded.ts");

/** The learner the fixtures are about. */
export const PLAYER = { id: "player-7f3a91", name: "Asha" } as const;

/** A planted value never reaches the browser; a test looks for this marker to prove it. */
export const PLANT_MARKER = "PLANTED-";

export function loadExamples(): LevelSet {
  // The examples have no solutions on disk, so those are not looked for.
  return loadLevelsOrThrow(EXAMPLES, { checkFiles: false });
}

export function contextFor(level: Level): TemplateContext {
  const plant: Record<string, string> = {};
  for (const action of level.setup) {
    if ("plant" in action) plant[action.plant.key] = `${PLANT_MARKER}${action.plant.key}`;
  }
  const port: Record<string, number> = {};
  for (const number of level.needs.ports ?? []) port[String(number)] = number;
  return { player: PLAYER, plant, port };
}

export interface Recorded {
  readonly GAME_STATE_NEW: GameState;
  readonly GAME_STATE_FRESH: GameState;
  readonly GAME_STATE_PLAYING: GameState;
  readonly LEVEL_VIEW_FIXTURES: readonly LevelView[];
  readonly LEVEL_VIEW_IN_PROGRESS: LevelView;
  readonly IDEAL_FIXTURE: Ideal;
}

/** What a learner who passed the file example might have written: right, but not word for word. */
const LEARNERS_DOCKERFILE = `FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
CMD ["node", "src/server.js"]
`;

export function record(set: LevelSet = loadExamples()): Recorded {
  const [first, second] = set.levels;
  if (first === undefined || second === undefined) {
    throw new Error("the examples must hold at least two levels");
  }
  const at = (minutes: number) => stamp(FIXTURE_T0, minutes * 60_000);

  const nobody: GameProgress = {
    player: { id: PLAYER.id, name: null },
    levels: {},
    checklist: [],
    impact: [],
  };
  const fresh: GameProgress = { ...nobody, player: { ...PLAYER } };
  // The first level passed on the second try; the second one started, with a guess locked, one
  // hint taken and two attempts, the last of them a "works, but wrong".
  const secondProgress = {
    ...NO_PROGRESS,
    started: true,
    attempts: 2,
    hintsRevealed: 1,
    guess: {
      option: second.brainstorm?.options[1]?.id ?? "a",
      reason: "I think every build starts from nothing.",
      at: at(-31),
    },
    lastVerdict: "works_but_wrong",
  } as const;
  const playing: GameProgress = {
    ...fresh,
    levels: {
      [first.id]: {
        ...NO_PROGRESS,
        started: true,
        passed: true,
        attempts: 2,
        hintsRevealed: 1,
        lastVerdict: "right",
      },
      [second.id]: secondProgress,
    },
    checklist:
      first.checklist === undefined
        ? []
        : [{ level: first.id, line: first.checklist, earnedAt: at(-48) }],
  };

  const view = (level: Level, progress = NO_PROGRESS, status: LevelView["status"] = "open") =>
    toLevelView({ level, cast: set.cast, context: contextFor(level), status, progress });

  const withFiles = set.levels.find((level) => level.ideal_files !== undefined) ?? second;

  return {
    GAME_STATE_NEW: toGameState(set.chapters, set.levels, nobody),
    GAME_STATE_FRESH: toGameState(set.chapters, set.levels, fresh),
    GAME_STATE_PLAYING: toGameState(set.chapters, set.levels, playing),
    // Each level as it looks when it is the one that is open and nothing has been done in it.
    LEVEL_VIEW_FIXTURES: set.levels.map((level) => view(level)),
    LEVEL_VIEW_IN_PROGRESS: view(second, secondProgress, "started"),
    IDEAL_FIXTURE: {
      level: withFiles.id,
      markdown: withFiles.ideal,
      files: (withFiles.ideal_files ?? []).map((file) => ({
        path: file.path,
        content: file.content,
        yours: file.path.endsWith("/Dockerfile") ? LEARNERS_DOCKERFILE : null,
      })),
    },
  };
}

const TYPES: Readonly<Record<keyof Recorded, string>> = {
  GAME_STATE_NEW: "GameState",
  GAME_STATE_FRESH: "GameState",
  GAME_STATE_PLAYING: "GameState",
  LEVEL_VIEW_FIXTURES: "readonly LevelView[]",
  LEVEL_VIEW_IN_PROGRESS: "LevelView",
  IDEAL_FIXTURE: "Ideal",
};

const NOTES: Readonly<Record<keyof Recorded, string>> = {
  GAME_STATE_NEW:
    "The very first load: the save file has no name yet, so the page shows the welcome screens.",
  GAME_STATE_FRESH:
    "A new game with the name set and nothing played: the first level is open, the rest are locked.",
  GAME_STATE_PLAYING:
    "A game under way: one level passed (a checklist line earned), the next started, the last locked.",
  LEVEL_VIEW_FIXTURES:
    "The three example levels (decision, file, terminal), each as the open level with nothing done in it.",
  LEVEL_VIEW_IN_PROGRESS:
    "The file example part-way: started, a guess locked, one hint shown, two attempts made.",
  IDEAL_FIXTURE:
    "The ideal answer of the file example, beside a learner's own Dockerfile; they have no .dockerignore.",
};

/** The text of recorded.ts for these values. */
export function renderRecorded(recorded: Recorded): string {
  const names = Object.keys(TYPES) as (keyof Recorded)[];
  const body = names
    .map(
      (name) =>
        `/** ${NOTES[name]} */\nexport const ${name}: ${TYPES[name]} = ${JSON.stringify(recorded[name], null, 2)};\n`,
    )
    .join("\n");
  return `/**
 * RECORDED, not written by hand. These are the example levels of levels/_examples as the real
 * loader and the real toLevelView and toGameState give them. To record again after a level
 * file or the contract changes:
 *
 *   DNR_RECORD=1 pnpm --filter @dnr/shared exec vitest run test/api/recorded.test.ts
 *
 * The test in that file fails while this file and the levels disagree.
 */
import type { Ideal } from "../ideal.js";
import type { LevelView } from "../level-view.js";
import type { GameState } from "../state.js";

${body}`;
}
