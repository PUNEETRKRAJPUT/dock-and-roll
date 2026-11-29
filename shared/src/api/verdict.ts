/**
 * `POST /api/levels/:id/verify`: the answer to Check my work. One of three verdicts (PLAN
 * section 4), one message for each check, and for a "works, but wrong" the antipattern that
 * fired and what the engine did to show the harm.
 */
import { z } from "zod";

import { VERIFIER_TYPES } from "../level/verify.js";
import {
  count,
  levelIdSchema,
  shortIdSchema,
  text,
  timeSchema,
  verdictKindSchema,
} from "./common.js";
import { CHECK_CAUSES } from "./constants.js";
import { checklistLineSchema, impactRowSchema } from "./state.js";

export const verdictCheckSchema = z
  .strictObject({
    /**
     * Where the check sits in the level's `verify` list, counted from 0, as a dotted path:
     * `"1"` for an entry that is one check (a flag, a quiz, an event), `"1.0"` for the first
     * check of an entry that has several; a drill's follow-up checks go one level deeper.
     * Unique in a verdict and the same from one attempt to the next.
     */
    id: text,
    /** The verifier type of the entry, for the chip on the row. */
    type: z.enum(VERIFIER_TYPES),
    ok: z.boolean(),
    /** Failed: the level's own sentence for this check. Passed: one line on what held. */
    message: text,
    /** A short name for the row. Left out, the page shows the type and the number. */
    title: text.optional(),
    /** How long the check took. */
    seconds: z.number().min(0).optional(),
    /** What should hold and what the engine found, for the opened row. */
    expected: z.string().optional(),
    saw: z.string().optional(),
    /** Only on a check that did not pass, and only when the engine knows one of these reasons. */
    cause: z.enum(CHECK_CAUSES).optional(),
  })
  .refine((check) => !(check.ok && check.cause !== undefined), {
    message: "a check that passed has no cause",
    path: ["cause"],
  });

/** One thing the engine did while proving an antipattern, and what it saw when it did. */
export const proofStepSchema = z.strictObject({
  at: timeSchema,
  /** "removed and recreated sp-postgres" */
  did: text,
  /** "bookings in the table: 0". Null when the step was only an action. */
  saw: text.nullable(),
});

export const firedAntipatternSchema = z.strictObject({
  id: shortIdSchema,
  title: text,
  /** The level's sentence: what works today and what it will cost. */
  message: text,
  /** Present when the level gives the antipattern a proof and the engine ran it. */
  proof: z.strictObject({ steps: z.array(proofStepSchema).min(1) }).optional(),
});

export const verdictSchema = z
  .strictObject({
    level: levelIdSchema,
    verdict: verdictKindSchema,
    /** 1 for the first time Check my work was pressed in this level. */
    attempt: z.number().int().min(1),
    at: timeSchema,
    /** In the level's order. */
    checks: z.array(verdictCheckSchema).min(1),
    /** The antipatterns that fired. Empty unless the verdict is `works_but_wrong`. */
    antipatterns: z.array(firedAntipatternSchema),
    /** What a `right` earned. Both null for the other two verdicts. */
    earned: z.strictObject({
      checklist: checklistLineSchema.nullable(),
      impact: impactRowSchema.nullable(),
    }),
    /**
     * Events the yard reported between the end of this level's setup and this check, the
     * engine's own actions not counted. With 0 here and every failed check `not_found`, the
     * page shows the wrong-shell block (design brief, section 7).
     */
    yardEvents: count,
    idealUnlocked: z.boolean(),
  })
  .superRefine((value, ctx) => {
    const failed = value.checks.some((check) => !check.ok);
    const fired = value.antipatterns.length > 0;
    const expected = failed ? "wrong" : fired ? "works_but_wrong" : "right";
    if (value.verdict !== expected) {
      const why = failed
        ? "a check failed"
        : fired
          ? "every check passed and an antipattern fired"
          : "every check passed and no antipattern fired";
      ctx.addIssue({
        code: "custom",
        message: `${why}, so the verdict is ${expected}, not ${value.verdict}`,
        path: ["verdict"],
      });
    }
    if (failed && fired) {
      ctx.addIssue({
        code: "custom",
        message: "an antipattern fires only when no check of the level failed",
        path: ["antipatterns"],
      });
    }
    const earnedSomething = value.earned.checklist !== null || value.earned.impact !== null;
    if (expected !== "right" && earnedSomething) {
      ctx.addIssue({
        code: "custom",
        message: "only a right verdict earns a checklist line or an impact row",
        path: ["earned"],
      });
    }
  });

export type VerdictCheck = z.output<typeof verdictCheckSchema>;
export type ProofStep = z.output<typeof proofStepSchema>;
export type FiredAntipattern = z.output<typeof firedAntipatternSchema>;
export type Verdict = z.output<typeof verdictSchema>;
