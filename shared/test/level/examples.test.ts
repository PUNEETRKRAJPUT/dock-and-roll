import { describe, expect, test } from "vitest";

import { loadLevelsOrThrow, renderDeep, type Level } from "../../src/index.js";
import { EXAMPLES } from "./helpers.js";

// The examples have no solutions on disk, so those are not looked for (the CLI does the same
// for a directory whose name starts with "_").
const set = loadLevelsOrThrow(EXAMPLES, { checkFiles: false });

function only(mode: Level["mode"]): Level {
  const found = set.levels.filter((level) => level.mode === mode);
  expect(found).toHaveLength(1);
  return found[0] as Level;
}

describe("the three example levels", () => {
  test("they validate, with the cast of levels/cast.yaml found one folder up", () => {
    expect(set.levels.map((level) => level.id)).toEqual([
      "ch2-09-subah-subah-pull-band",
      "ch4-01-ek-line-badli-poora-install",
      "ch6-02-container-gaya-bookings-nahi",
    ]);
    expect(set.chapters.map((chapter) => chapter.station)).toEqual([
      "Lucknow Charbagh",
      "Tundla Junction",
      "Ghaziabad Junction",
    ]);
    expect(set.cast.map((member) => member.id)).toEqual([
      "vandana",
      "shashwat",
      "garima",
      "bhavna",
      "pawan",
      "gurleen",
      "saba",
      "anamika",
      "lalit",
      "saxena_ji",
      "tanuj",
    ]);
  });

  test("the terminal one is judged by a flag and by state, and its setup leaves an sp-* container", () => {
    const level = only("terminal");
    const types = level.verify.map((entry) => entry.type);
    expect(types).toContain("flag");
    expect(types).toContain("state");
    const started = level.setup.flatMap((action) => ("run" in action ? [action.run.name] : []));
    expect(started).toEqual(["sp-search-api-old"]);
  });

  test("the file one uses file, image and build, and proves its antipattern with a drill", () => {
    const level = only("file");
    expect(level.verify.map((entry) => entry.type).sort()).toEqual(["build", "file", "image"]);
    const [antipattern] = level.antipatterns;
    expect(antipattern?.proof?.type).toBe("drill");
    expect(antipattern?.proof?.timing).toEqual({ baseline: "grace_period", min_ratio: 0.8 });
    expect(Object.keys(level.solutions.works_but_wrong)).toEqual([antipattern?.id]);
  });

  test("the decision one is a quiz with a right, a wrong and a works-but-wrong option", () => {
    const level = only("decision");
    const [quiz] = level.verify;
    expect(quiz?.type).toBe("quiz");
    if (quiz?.type !== "quiz") return;
    expect(quiz.options.filter((option) => option.correct)).toHaveLength(1);
    expect(quiz.options.some((option) => option.fail !== undefined)).toBe(true);
    expect(quiz.options.find((option) => option.antipattern)?.antipattern).toBe(
      level.antipatterns[0]?.id,
    );
    expect(level.setup).toEqual([]);
  });

  // docs/fiction.md, section 7. The schema allows 3 to 10 messages; a real thread has 6 to 10,
  // at most one exclamation mark, speaks to the learner by name and ends with whoever leads it.
  test.each(set.levels.map((level) => [level.id, level] as const))(
    "the chat of %s keeps the fiction bible's thread format",
    (_, level) => {
      const { messages } = level.chat;
      expect(messages.length).toBeGreaterThanOrEqual(6);
      expect(messages.length).toBeLessThanOrEqual(10);
      const all = messages.map((message) => message.text).join(" ");
      expect(all.split("!").length - 1).toBeLessThanOrEqual(1);
      expect(all).toContain("{{player.name}}");
      expect(messages.at(-1)?.from).toBe("vandana");
    },
  );

  test("every example renders: no game variable is left, and nothing else is touched", () => {
    for (const level of set.levels) {
      const plant = Object.fromEntries(
        level.setup.flatMap((action) => ("plant" in action ? [[action.plant.key, "SP-TEST"]] : [])),
      );
      const port = Object.fromEntries((level.needs.ports ?? []).map((n) => [String(n), n + 100]));
      const shown = renderDeep(level, { player: { name: "Asha", id: "p1" }, plant, port });
      const text = JSON.stringify(shown);
      expect(text).not.toMatch(/\{\{\s*(player|plant|port)\./);
      expect(text).toContain("Asha");
    }
  });
});
