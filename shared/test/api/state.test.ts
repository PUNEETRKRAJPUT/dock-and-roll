import { describe, expect, test } from "vitest";

import {
  GAME_STATE_FRESH,
  GAME_STATE_NEW,
  GAME_STATE_PLAYING,
  gameStateSchema,
  IDEAL_AFTER_ATTEMPTS,
  isIdealUnlocked,
  levelStatuses,
  NO_PROGRESS,
  playerNameSchema,
  toGameState,
  type GameProgress,
  type LevelProgress,
} from "../../src/index.js";
import { loadExamples, PLAYER } from "./record.js";

const set = loadExamples();
const [first, second, third] = set.levels.map((level) => level.id) as [string, string, string];
const levels = [{ id: "a" }, { id: "b" }, { id: "c" }];
const started: LevelProgress = { ...NO_PROGRESS, started: true };
const passed: LevelProgress = { ...NO_PROGRESS, started: true, passed: true };

describe("levels open in order", () => {
  test("in a new game only the first level is open", () => {
    expect(levelStatuses(levels, {})).toEqual({ a: "open", b: "locked", c: "locked" });
  });

  test("a level whose setup has run is started, and the next stays locked", () => {
    expect(levelStatuses(levels, { a: started })).toEqual({
      a: "started",
      b: "locked",
      c: "locked",
    });
  });

  test("passing a level opens the one after it", () => {
    expect(levelStatuses(levels, { a: passed })).toEqual({ a: "passed", b: "open", c: "locked" });
    expect(levelStatuses(levels, { a: passed, b: passed, c: passed })).toEqual({
      a: "passed",
      b: "passed",
      c: "passed",
    });
  });

  test("a later level that is passed stays passed, but opens nothing before it", () => {
    expect(levelStatuses(levels, { c: passed })).toEqual({ a: "open", b: "locked", c: "passed" });
  });

  test("a locked level is locked even if its setup once ran", () => {
    expect(levelStatuses(levels, { b: started }).b).toBe("locked");
  });
});

describe("the ideal answer", () => {
  test("opens after a pass or the third attempt", () => {
    expect(IDEAL_AFTER_ATTEMPTS).toBe(3);
    expect(isIdealUnlocked({ passed: false, attempts: 0 })).toBe(false);
    expect(isIdealUnlocked({ passed: false, attempts: 2 })).toBe(false);
    expect(isIdealUnlocked({ passed: false, attempts: 3 })).toBe(true);
    expect(isIdealUnlocked({ passed: true, attempts: 1 })).toBe(true);
  });
});

describe("toGameState", () => {
  const progress: GameProgress = {
    player: { ...PLAYER },
    levels: { [first]: passed, [second]: { ...started, attempts: 2, hintsRevealed: 1 } },
    checklist: [],
    impact: [],
  };

  test("gives the chapters in route order with their levels, statuses and the next level", () => {
    const state = toGameState(set.chapters, set.levels, progress);
    expect(gameStateSchema.safeParse(state).error?.issues ?? []).toEqual([]);
    expect(state.chapters.map((chapter) => [chapter.id, chapter.station])).toEqual([
      ["ch2", "Lucknow Charbagh"],
      ["ch4", "Tundla Junction"],
      ["ch6", "Ghaziabad Junction"],
    ]);
    const all = state.chapters.flatMap((chapter) => chapter.levels);
    expect(all.map((level) => [level.id, level.status])).toEqual([
      [first, "passed"],
      [second, "started"],
      [third, "locked"],
    ]);
    expect(all[1]).toMatchObject({ attempts: 2, hintsUsed: 1, mode: "file", daemon: "dev" });
    expect(state.nextLevel).toBe(second);
    // All three examples earn a checklist line.
    expect(state.checklistTotal).toBe(3);
  });

  test("says there is no next level once every level is passed", () => {
    const done = { [first]: passed, [second]: passed, [third]: passed };
    const state = toGameState(set.chapters, set.levels, { ...progress, levels: done });
    expect(state.nextLevel).toBeNull();
  });

  test("the recorded states are a first load, a new game and a game under way", () => {
    expect(GAME_STATE_NEW.player.name).toBeNull();
    expect(GAME_STATE_FRESH.player.name).toBe(PLAYER.name);
    expect(GAME_STATE_FRESH.nextLevel).toBe(first);
    expect(GAME_STATE_FRESH.checklist).toEqual([]);
    const playing = GAME_STATE_PLAYING.chapters.flatMap((chapter) => chapter.levels);
    expect(playing.map((level) => [level.status, level.lastVerdict])).toEqual([
      ["passed", "right"],
      ["started", "works_but_wrong"],
      ["locked", null],
    ]);
    expect(GAME_STATE_PLAYING.checklist.map((line) => line.level)).toEqual([first]);
  });
});

describe("a player's name", () => {
  test.each(["Asha", "Md. Irfan", "Anne-Marie D'Souza", "Jo", "K. R. Narayanan Iyer Jr."])(
    "%s is a name",
    (name) => {
      expect(playerNameSchema.safeParse(name).success).toBe(true);
    },
  );

  test.each(["", "A", " Asha", "Asha ", "आशा", "asha99", "x".repeat(25), "<b>Asha</b>"])(
    "%j is not",
    (name) => {
      expect(playerNameSchema.safeParse(name).success).toBe(false);
    },
  );
});
