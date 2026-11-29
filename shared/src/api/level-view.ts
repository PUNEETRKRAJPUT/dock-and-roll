/**
 * `GET /api/levels/:id`: what the browser may see of a level, with its templates filled in.
 *
 * The level file's own keys keep their spelling (`show_me`, `memory_mb`, `min_chars`), so the
 * view reads like the file; what the engine adds is camelCase (`idealUnlocked`). What a
 * learner could cheat with is not here at all: no `verify`, no `antipatterns`, no `solutions`,
 * no answer of a flag or a quiz, no hint that has not been revealed, no `ideal` and no
 * checklist line (the wording is never shown before it is earned).
 */
import { z } from "zod";

import { CHANNELS } from "../level/route.js";
import { DAEMONS, IMPACT_METRICS, MODES, SHOW_ME } from "../level/schema.js";
import {
  chapterIdSchema,
  count,
  levelIdSchema,
  levelStatusSchema,
  shortIdSchema,
  text,
  timeSchema,
  verdictKindSchema,
} from "./common.js";

const chatMessage = z.strictObject({
  /** The story time, "09:31". */
  at: text,
  /** The cast id, for the avatar. */
  from: text,
  /** The name shown beside the message, from the cast file. */
  name: text,
  /** Hinglish, with `{{player.name}}` filled in. */
  text,
});

/** The guess the learner locked before any teaching. It is kept and shown back, never marked. */
export const brainstormGuessSchema = z.strictObject({
  /** The id of the option they chose. */
  option: shortIdSchema,
  /** Their one line of reasoning, exactly as typed; null when they left it empty. */
  reason: z.string().nullable(),
  at: timeSchema,
});

/** A quiz as the page shows it: the options carry no verdict. */
const quizView = z.strictObject({
  /** Answers go back to the engine under this id. */
  id: shortIdSchema,
  question: text,
  /** `one`: pick an option. `many`: mark every right option (a review). */
  select: z.enum(["one", "many"]),
  options: z.array(z.strictObject({ id: shortIdSchema, label: text })).min(2),
  /** The one line of reasoning the quiz asks for, and how short it may be. Null: none asked. */
  reason: z.strictObject({ min_chars: count }).nullable(),
});

export const levelViewSchema = z.strictObject({
  id: levelIdSchema,
  chapter: chapterIdSchema,
  /** The chapter's station, for the level strip. */
  station: text,
  title: text,
  mode: z.enum(MODES),
  daemon: z.enum(DAEMONS),
  needs: z.strictObject({
    images: z.array(text),
    memory_mb: count,
    /** The published ports the level uses, as the learner's machine sees them. */
    ports: z.array(z.number().int()),
  }),
  show_me: z.enum(SHOW_ME),

  // The seven beats, in order.
  chat: z.strictObject({
    channel: z.enum(CHANNELS),
    /** The story date: a day and a month, never a year. */
    date: text,
    messages: z.array(chatMessage).min(1),
  }),
  /** Markdown: what is already built. Null: the level starts with nothing to explain. */
  exists: text.nullable(),
  /** Null only in an interview level, which has no brainstorm. */
  brainstorm: z
    .strictObject({
      prompt: text,
      options: z.array(z.strictObject({ id: shortIdSchema, label: text })).min(2),
      guess: brainstormGuessSchema.nullable(),
    })
    .nullable(),
  /** Markdown, English. */
  teach: text.nullable(),
  docs: z.strictObject({ url: z.url(), title: text }).nullable(),
  /** Markdown, English: what to do. */
  task: text,
  /** What the build beat asks the learner to fill in or to write. */
  inputs: z.strictObject({
    /** One answer box for each: the id to send the answer under, and its label. */
    flags: z.array(z.strictObject({ id: shortIdSchema, prompt: text })),
    quizzes: z.array(quizView),
    /** Files under `workspace/` that Check my work will read. */
    files: z.array(text),
  }),
  hints: z.strictObject({
    /** The hints shown so far, in order. A shown hint stays shown. */
    revealed: z.array(text),
    remaining: count,
  }),
  /** Only in an interview level: the clock and the follow-up questions. */
  interview: z
    .strictObject({ minutes: count, hint_cost: count, questions: z.array(quizView).min(1) })
    .nullable(),
  /** What the level has the learner measure for the impact log, if anything. */
  impact: z.strictObject({ metric: z.enum(IMPACT_METRICS), label: text }).nullable(),

  // Where the learner stands.
  status: levelStatusSchema,
  attempts: count,
  lastVerdict: verdictKindSchema.nullable(),
  /** True after a pass or the third attempt: `GET .../ideal` will answer. */
  idealUnlocked: z.boolean(),
});

export type LevelView = z.output<typeof levelViewSchema>;
export type BrainstormGuess = z.output<typeof brainstormGuessSchema>;
export type QuizView = z.output<typeof quizView>;
