import { describe, expect, test } from "vitest";

import {
  LEVEL_VIEW_FIXTURES,
  levelViewSchema,
  NO_PROGRESS,
  TemplateError,
  toLevelView,
  type Level,
  type LevelProgress,
} from "../../src/index.js";
import { keysIn, stringsIn } from "./helpers.js";
import { contextFor, loadExamples, PLANT_MARKER, PLAYER } from "./record.js";

const set = loadExamples();

function view(level: Level, progress: LevelProgress = NO_PROGRESS) {
  return toLevelView({
    level,
    cast: set.cast,
    context: contextFor(level),
    status: "started",
    progress,
  });
}

/** Every `fail` and `missed` sentence a level holds, at any depth: the answer key in words. */
function sentencesOfTheKey(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(sentencesOfTheKey);
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, item]) =>
    (key === "fail" || key === "missed") && typeof item === "string"
      ? [item]
      : sentencesOfTheKey(item),
  );
}

/** Text that must never reach the browser before it is earned, for one level. */
function secretsOf(level: Level): string[] {
  return [
    ...sentencesOfTheKey(level.verify),
    ...sentencesOfTheKey(level.interview ?? {}),
    ...level.antipatterns.flatMap((antipattern) => [antipattern.title, antipattern.message]),
    level.ideal,
    ...(level.ideal_files ?? []).map((file) => file.content),
    ...(level.checklist === undefined ? [] : [level.checklist]),
    level.solutions.right,
    ...level.solutions.wrong,
    ...Object.values(level.solutions.works_but_wrong),
    ...level.verify.flatMap((entry) =>
      entry.type === "flag" && entry.answer !== undefined ? [entry.answer] : [],
    ),
  ];
}

/** Keys of a level file that are the answer key, and so are never keys of a view. */
const KEYS_OF_THE_KEY = [
  "verify",
  "antipatterns",
  "solutions",
  "setup",
  "ideal",
  "ideal_files",
  "checklist",
  "answer",
  "answer_from",
  "fail",
  "missed",
  "correct",
  "antipattern",
  "is_reasonable",
  "proof",
];

describe("the three example levels as LevelViews", () => {
  test("the loader gives the three examples", () => {
    expect(set.levels.map((level) => level.mode)).toEqual(["decision", "file", "terminal"]);
  });

  test.each(set.levels.map((level) => ({ id: level.id, level })))(
    "$id renders to a valid LevelView",
    ({ level }) => {
      const rendered = view(level);
      expect(levelViewSchema.safeParse(rendered).error?.issues ?? []).toEqual([]);
      expect(rendered).toMatchObject({ id: level.id, mode: level.mode, title: level.title });
      expect(rendered.chat.messages).toHaveLength(level.chat.messages.length);
    },
  );

  test.each(set.levels.map((level) => ({ id: level.id, level })))(
    "$id has no verify and no solution text in it",
    ({ level }) => {
      const rendered = view(level, { ...NO_PROGRESS, started: true, attempts: 2 });
      const keys = new Set(keysIn(rendered));
      expect(KEYS_OF_THE_KEY.filter((key) => keys.has(key))).toEqual([]);

      const text = stringsIn(rendered).join("\n");
      const secrets = secretsOf(level);
      // Each example has checks with a `fail`, an antipattern, an ideal answer and solutions.
      expect(secrets.length).toBeGreaterThan(8);
      expect(secrets.filter((secret) => text.includes(secret))).toEqual([]);
      expect(text).not.toContain("solutions/");
      // Planted values are answers. The terminal example plants three.
      expect(text).not.toContain(PLANT_MARKER);
    },
  );

  test("templates are filled in: the player's name is in the chat, no braces of ours are left", () => {
    for (const level of set.levels) {
      const rendered = view(level);
      const chat = rendered.chat.messages.map((message) => message.text).join("\n");
      expect(chat).toContain(PLAYER.name);
      expect(stringsIn(rendered).join("\n")).not.toMatch(/\{\{\s*(player|plant|port)\./);
    }
  });

  test("a chat message carries the name the cast file gives its speaker", () => {
    const [first] = set.levels;
    const names = view(first as Level).chat.messages.map((message) => [message.from, message.name]);
    expect(names).toContainEqual(["vandana", "Vandana"]);
    expect(names).toContainEqual(["saba", "Saba"]);
  });

  test("what the build beat needs is there: the flag's prompt, the quiz without its key, the files", () => {
    const [decision, file, terminal] = set.levels.map((level) => view(level));
    expect(terminal?.inputs.flags).toEqual([
      { id: "last_booking", prompt: "Booking id on the last line of bookings.txt" },
    ]);
    expect(file?.inputs.files).toEqual(["workspace/search-api/Dockerfile"]);
    const [quiz] = decision?.inputs.quizzes ?? [];
    expect(quiz).toMatchObject({ id: "hub_limit_fix", select: "one", reason: { min_chars: 20 } });
    expect(quiz?.options.map((option) => Object.keys(option))).toEqual([
      ["id", "label"],
      ["id", "label"],
      ["id", "label"],
      ["id", "label"],
    ]);
    expect(decision?.brainstorm?.options.map((option) => Object.keys(option))).toEqual([
      ["id", "label"],
      ["id", "label"],
      ["id", "label"],
      ["id", "label"],
    ]);
  });

  test("hints come one at a time, and the ones not yet shown are not sent", () => {
    const terminal = set.levels.find((level) => level.mode === "terminal") as Level;
    expect(view(terminal).hints).toEqual({ revealed: [], remaining: 4 });
    const two = view(terminal, { ...NO_PROGRESS, started: true, hintsRevealed: 2 });
    expect(two.hints.remaining).toBe(2);
    expect(two.hints.revealed).toHaveLength(2);
    const sent = stringsIn(two).join("\n");
    // The hints hold `backticks`, not templates, so the level's text is what was sent.
    expect(sent).toContain(terminal.hints[1]);
    expect(sent).not.toContain(terminal.hints[2]);
    const all = view(terminal, { ...NO_PROGRESS, started: true, hintsRevealed: 99 });
    expect(all.hints).toMatchObject({ remaining: 0 });
    expect(all.hints.revealed).toHaveLength(4);
  });

  test("the learner's guess comes back exactly as typed, braces and all", () => {
    const terminal = set.levels.find((level) => level.mode === "terminal") as Level;
    const guess = {
      option: "b",
      reason: "is it {{plant.last_booking}}? or {{player.name}}",
      at: "2026-11-29T04:12:00.000000000Z",
    };
    const rendered = view(terminal, { ...NO_PROGRESS, started: true, guess });
    expect(rendered.brainstorm?.guess).toEqual(guess);
    expect(stringsIn(rendered).join("\n")).not.toContain(PLANT_MARKER);
  });

  test("status, attempts, the last verdict and the ideal lock follow the progress", () => {
    const [level] = set.levels as [Level];
    expect(view(level)).toMatchObject({ attempts: 0, lastVerdict: null, idealUnlocked: false });
    const twice = view(level, { ...NO_PROGRESS, started: true, attempts: 2, lastVerdict: "wrong" });
    expect(twice).toMatchObject({ attempts: 2, lastVerdict: "wrong", idealUnlocked: false });
    const third = view(level, { ...NO_PROGRESS, started: true, attempts: 3, lastVerdict: "wrong" });
    expect(third.idealUnlocked).toBe(true);
    const passed = view(level, { ...NO_PROGRESS, passed: true, attempts: 1, lastVerdict: "right" });
    expect(passed.idealUnlocked).toBe(true);
  });

  test("a port the level asks for is sent as the port that really answers", () => {
    const [level] = set.levels as [Level];
    const withPort = {
      ...level,
      needs: { ...level.needs, ports: [8080] },
      task: "Open {{port.8080}}.",
    };
    const rendered = toLevelView({
      level: withPort,
      cast: set.cast,
      context: { player: PLAYER, plant: {}, port: { "8080": 24100 } },
      status: "open",
      progress: NO_PROGRESS,
    });
    expect(rendered.needs.ports).toEqual([24100]);
    expect(rendered.task).toBe("Open 24100.");
  });

  test("text that needs a value the context does not have is an error, not a blank", () => {
    const [level] = set.levels as [Level];
    const needsPlant = { ...level, task: "The token is {{plant.token}}." };
    expect(() =>
      toLevelView({
        level: needsPlant,
        cast: set.cast,
        context: { player: PLAYER, plant: {}, port: {} },
        status: "open",
        progress: NO_PROGRESS,
      }),
    ).toThrow(TemplateError);
  });

  test("the recorded views are these levels, as the open level with nothing done", () => {
    expect(LEVEL_VIEW_FIXTURES.map((fixture) => fixture.id)).toEqual(
      set.levels.map((level) => level.id),
    );
    for (const fixture of LEVEL_VIEW_FIXTURES) {
      expect(fixture).toMatchObject({ status: "open", attempts: 0, idealUnlocked: false });
    }
  });
});
