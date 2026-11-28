/**
 * A quiz: the one verifier that grades a choice. A decision level asks one, a review level asks
 * the learner to mark every right option, and an interview's follow-up questions are quizzes too.
 *
 * An option carries its own verdict, so a quiz has no separate `fail`: a wrong option holds the
 * sentence shown when it is picked.
 */
import { z } from "zod";

import { sentence, shortId, wholeNumber } from "./fields.js";

const quizOption = z
  .strictObject({
    id: shortId,
    label: sentence,
    /** This option is right. */
    correct: z
      .literal(true, { error: 'is written only as "correct: true", on a right option' })
      .optional(),
    /** This option is accepted but fires the antipattern with this id: "works, but wrong". */
    antipattern: shortId.optional(),
    /** This option is wrong, and this is what the learner is told when they pick it. */
    fail: sentence.optional(),
    /** With `select: many`: what the learner is told when they leave this right option out. */
    missed: sentence.optional(),
  })
  .superRefine((value, ctx) => {
    const verdicts = ["correct", "antipattern", "fail"].filter(
      (key) => value[key as "correct" | "antipattern" | "fail"] !== undefined,
    );
    if (verdicts.length !== 1) {
      ctx.addIssue({
        code: "custom",
        message:
          verdicts.length === 0
            ? 'says nothing about the option: write "correct: true", or "fail" with the sentence shown when it is picked, or "antipattern" with an id'
            : `has ${verdicts.join(" and ")}; an option is right, wrong or works-but-wrong, never two`,
      });
    }
  });

export const quizBody = {
  /** Answers are sent to the engine under this id. */
  id: shortId,
  question: sentence,
  /** `one`: pick an option. `many`: mark every right option (a review). */
  select: z.enum(["one", "many"]).default("one"),
  options: z.array(quizOption).min(2).max(8),
  /** The one line of reasoning a decision asks for. It is kept and shown back, not graded. */
  reason: z.strictObject({ min_chars: wholeNumber(1, 200).default(20), fail: sentence }).optional(),
};

interface QuizLike {
  readonly select: "one" | "many";
  readonly options: readonly {
    readonly id: string;
    readonly correct?: true | undefined;
    readonly antipattern?: string | undefined;
    readonly missed?: string | undefined;
  }[];
}

export function quizProblems(quiz: QuizLike, ctx: z.RefinementCtx): void {
  const seen = new Set<string>();
  quiz.options.forEach((option, index) => {
    const at = (message: string, key: string) =>
      ctx.addIssue({ code: "custom", message, path: ["options", index, key] });
    if (seen.has(option.id)) at(`duplicate option id "${option.id}"`, "id");
    seen.add(option.id);
    const many = quiz.select === "many";
    if (many && option.correct && option.missed === undefined) {
      ctx.addIssue({
        code: "custom",
        message:
          'missing "missed": with select: many, a right option says what to tell a learner who leaves it out',
        path: ["options", index],
      });
    }
    if (option.missed !== undefined && !(many && option.correct)) {
      at('"missed" belongs to a right option of a select: many quiz', "missed");
    }
    if (many && option.antipattern !== undefined) {
      at(
        '"antipattern" needs select: one, where a single choice decides the verdict',
        "antipattern",
      );
    }
  });
  if (!quiz.options.some((option) => option.correct)) {
    ctx.addIssue({
      code: "custom",
      message: "no option is marked correct: true",
      path: ["options"],
    });
  }
}

/** A follow-up question of an interview level: a quiz without the `type` key. */
export const questionSchema = z.strictObject(quizBody).superRefine(quizProblems);
export type Question = z.output<typeof questionSchema>;
