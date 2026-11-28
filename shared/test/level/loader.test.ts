import { join } from "node:path";

import { describe, expect, test } from "vitest";

import {
  LevelLoadError,
  loadLevelsOrThrow,
  SETUP_ACTIONS,
  VERIFIER_TYPES,
  type Detector,
  type Level,
  type SetupAction,
  type Verifier,
} from "../../src/index.js";
import { FIXTURES } from "./helpers.js";

const VALID = join(FIXTURES, "valid");
const set = loadLevelsOrThrow(VALID, { checkFiles: false });
const everything = set.byId["ch7-01-every-verifier"] as Level;

/** Compile-time proof that the types say what the engine needs; it also runs. */
function firstFailSentence(entry: Verifier): string {
  switch (entry.type) {
    case "flag":
    case "event":
      return entry.fail;
    case "quiz":
      return entry.options.find((option) => option.fail !== undefined)?.fail ?? "";
    case "drill": {
      const after = entry.then?.[0];
      return entry.timing?.fail ?? (after ? firstFailSentence(after) : "");
    }
    case "state":
    case "probe":
    case "image":
    case "build":
    case "file":
    case "traffic":
      return entry.checks[0]?.fail ?? "";
  }
}

function nameOf(action: SetupAction): string {
  return Object.keys(action)[0] ?? "";
}

describe("the loader", () => {
  test("chapters come in route order and levels in the order their chapter lists them", () => {
    expect(set.chapters.map((chapter) => chapter.id)).toEqual(["ch7", "chf"]);
    expect(set.levels.map((level) => level.id)).toEqual([
      "ch7-02-interview",
      "ch7-01-every-verifier",
      "chf-01-review",
    ]);
    expect(Object.keys(set.byId).sort()).toEqual(set.levels.map((level) => level.id).sort());
    expect(set.files["ch7-02-interview"]).toBe(join(VALID, "ch07-new-delhi", "02-interview.yaml"));
    expect(set.files["chf"]).toBe(join(VALID, "chf-shimla", "chapter.yaml"));
  });

  test("a folder that starts with _ is not read: fixtures/valid/_drafts holds a broken file", () => {
    expect(set.chapters).toHaveLength(2);
    expect(Object.values(set.files).some((file) => file.includes("_drafts"))).toBe(false);
  });

  test("what it returns is frozen all the way down", () => {
    expect(Object.isFrozen(set)).toBe(true);
    expect(Object.isFrozen(set.levels)).toBe(true);
    expect(Object.isFrozen(everything.verify[0])).toBe(true);
    expect(Object.isFrozen(everything.chat.messages[0])).toBe(true);
    expect(() => {
      (everything as { title: string }).title = "changed";
    }).toThrow(TypeError);
  });

  test("defaults are filled in", () => {
    const review = set.byId["chf-01-review"] as Level;
    expect(review.daemon).toBe("dev");
    expect(review.show_me).toBe("none");
    expect(review.setup).toEqual([]);
    expect(review.antipatterns).toEqual([]);
    expect(review.solutions.works_but_wrong).toEqual({});
    const probe = everything.verify.find((entry) => entry.type === "probe" && entry.tcp);
    expect(probe).toMatchObject({ timeout_ms: 3000, retry_for_seconds: 0 });
    const flag = everything.verify.find((entry) => entry.type === "flag");
    expect(flag).toMatchObject({ match: "exact" });
    const build = everything.antipatterns[1]?.verify?.find((entry) => entry.type === "build");
    expect(build).toMatchObject({ dockerfile: "Dockerfile" });
  });

  test("one level can use every verifier type and every setup action", () => {
    expect(new Set(everything.verify.map((entry) => entry.type))).toEqual(new Set(VERIFIER_TYPES));
    expect(new Set(everything.setup.map(nameOf))).toEqual(new Set(SETUP_ACTIONS));
    for (const entry of everything.verify) {
      expect(firstFailSentence(entry), entry.type).not.toBe("");
    }
  });

  test("a detector has the shape of a verifier and no fail sentence anywhere", () => {
    const detectors: readonly Detector[] = everything.antipatterns[1]?.verify ?? [];
    expect(detectors.map((entry) => entry.type)).toEqual([
      "image",
      "state",
      "probe",
      "file",
      "build",
      "event",
    ]);
    expect(JSON.stringify(detectors)).not.toContain('"fail"');
    expect(JSON.stringify(everything.antipatterns[1]?.proof)).not.toContain('"fail"');
  });

  test("an interview level carries its clock and its follow-up questions", () => {
    const interview = set.byId["ch7-02-interview"] as Level;
    expect(interview.daemon).toBe("prod");
    expect(interview.brainstorm).toBeUndefined();
    expect(interview.interview).toMatchObject({ minutes: 20, hint_cost: 2 });
    expect(interview.interview?.questions.map((question) => question.select)).toEqual([
      "one",
      "many",
    ]);
  });

  test("the throwing form lists every problem in one error", () => {
    let thrown: unknown;
    try {
      loadLevelsOrThrow(join(FIXTURES, "invalid"), { checkFiles: false });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(LevelLoadError);
    const error = thrown as LevelLoadError;
    expect(error.issues.length).toBeGreaterThan(40);
    expect(error.message).toMatch(
      /01-unknown-key\.yaml:\d+: setup\[0\]\.run: unknown key "detach"/,
    );
  });
});
