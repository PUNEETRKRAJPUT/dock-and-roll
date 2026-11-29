import { describe, expect, test } from "vitest";

import {
  VERDICT_FIXTURES,
  VERDICT_RIGHT,
  VERDICT_WORKS_BUT_WRONG,
  VERDICT_WRONG,
  verdictSchema,
  type Level,
  type Verdict,
} from "../../src/index.js";
import { loadExamples } from "./record.js";

const set = loadExamples();

/** The verify entry and, for an id like "3.2", the check inside it that a verdict's check names. */
function checkOf(level: Level, id: string): { type: string; fail: string | undefined } | undefined {
  const [entryIndex, checkIndex] = id.split(".").map(Number);
  const entry = level.verify[entryIndex ?? -1] as
    { type: string; fail?: string; checks?: { fail?: string }[] } | undefined;
  if (entry === undefined) return undefined;
  if (checkIndex === undefined) return { type: entry.type, fail: entry.fail };
  const check = entry.checks?.[checkIndex];
  return check === undefined ? undefined : { type: entry.type, fail: check.fail };
}

describe("the three verdict fixtures", () => {
  test.each(Object.values(VERDICT_FIXTURES))(
    "$verdict: every check is a check of its level, and failure text is the level's own",
    (verdict) => {
      const level = set.byId[verdict.level] as Level;
      expect(level).toBeDefined();
      for (const check of verdict.checks) {
        const source = checkOf(level, check.id);
        expect(source, `check ${check.id}`).toBeDefined();
        expect(check.type).toBe(source?.type);
        if (!check.ok && check.cause === undefined) expect(check.message).toBe(source?.fail);
      }
      expect(new Set(verdict.checks.map((check) => check.id)).size).toBe(verdict.checks.length);
    },
  );

  test("wrong: one check failed with its sentence, the one after it was not run, nothing fired", () => {
    const failed = VERDICT_WRONG.checks.filter((check) => !check.ok);
    expect(failed.map((check) => [check.id, check.cause])).toEqual([
      ["3.2", undefined],
      ["3.3", "earlier_check_failed"],
    ]);
    expect(VERDICT_WRONG.antipatterns).toEqual([]);
    expect(VERDICT_WRONG.earned).toEqual({ checklist: null, impact: null });
  });

  test("works, but wrong: every check passed, the level's antipattern fired, with a proof", () => {
    expect(VERDICT_WORKS_BUT_WRONG.checks.every((check) => check.ok)).toBe(true);
    const level = set.byId[VERDICT_WORKS_BUT_WRONG.level] as Level;
    const [fired] = VERDICT_WORKS_BUT_WRONG.antipatterns;
    const [declared] = level.antipatterns;
    expect(fired).toMatchObject({
      id: declared?.id,
      title: declared?.title,
      message: declared?.message,
    });
    // The level proves this antipattern with a timed stop, so the verdict carries the steps.
    expect(declared?.proof?.action).toBe("stop");
    const steps = fired?.proof?.steps ?? [];
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps.map((step) => step.at)).toEqual(steps.map((step) => step.at).sort());
    expect(steps.some((step) => step.saw !== null)).toBe(true);
  });

  test("right: the level's checklist line and impact row are earned, and the ideal opens", () => {
    const level = set.byId[VERDICT_RIGHT.level] as Level;
    expect(VERDICT_RIGHT.checks.every((check) => check.ok)).toBe(true);
    expect(VERDICT_RIGHT.earned.checklist?.line).toBe(level.checklist);
    expect(VERDICT_RIGHT.earned.impact).toMatchObject({
      metric: level.impact?.metric,
      label: level.impact?.label,
    });
    expect(VERDICT_RIGHT.idealUnlocked).toBe(true);
  });
});

describe("the three verdicts are told apart by what is in them", () => {
  const withVerdict = (base: Verdict, verdict: Verdict["verdict"]) => ({ ...base, verdict });
  const messages = (value: unknown) =>
    verdictSchema.safeParse(value).error?.issues.map((issue) => issue.message) ?? [];

  test("a failed check means wrong", () => {
    expect(messages(withVerdict(VERDICT_WRONG, "right"))).toEqual([
      "a check failed, so the verdict is wrong, not right",
    ]);
  });

  test("every check passed and an antipattern fired means works, but wrong", () => {
    expect(messages(withVerdict(VERDICT_WORKS_BUT_WRONG, "right"))).toEqual([
      "every check passed and an antipattern fired, so the verdict is works_but_wrong, not right",
    ]);
  });

  test("every check passed and nothing fired means right", () => {
    expect(messages(withVerdict(VERDICT_RIGHT, "wrong"))).toEqual([
      "every check passed and no antipattern fired, so the verdict is right, not wrong",
    ]);
  });

  test("an antipattern cannot fire beside a failed check", () => {
    const both = { ...VERDICT_WRONG, antipatterns: VERDICT_WORKS_BUT_WRONG.antipatterns };
    expect(messages(both)).toEqual(["an antipattern fires only when no check of the level failed"]);
  });

  test("only a right verdict earns anything", () => {
    const earned = { ...VERDICT_WRONG, earned: VERDICT_RIGHT.earned };
    expect(messages(earned)).toEqual([
      "only a right verdict earns a checklist line or an impact row",
    ]);
  });

  test("a check that passed has no cause, and a verdict has at least one check", () => {
    const [first] = VERDICT_RIGHT.checks;
    const passedWithCause = { ...VERDICT_RIGHT, checks: [{ ...first, cause: "not_found" }] };
    expect(messages(passedWithCause)).toEqual(["a check that passed has no cause"]);
    expect(verdictSchema.safeParse({ ...VERDICT_RIGHT, checks: [] }).success).toBe(false);
  });

  test("the wrong-shell case can be said: nothing found, and the yard saw nothing", () => {
    const sawNothing: Verdict = {
      ...VERDICT_WRONG,
      yardEvents: 0,
      checks: [
        {
          id: "3.0",
          type: "state",
          ok: false,
          cause: "not_found",
          message:
            "There is no container named sp-search-api. Start one, and give it that exact name with --name.",
        },
      ],
    };
    expect(verdictSchema.safeParse(sawNothing).error?.issues ?? []).toEqual([]);
  });
});
