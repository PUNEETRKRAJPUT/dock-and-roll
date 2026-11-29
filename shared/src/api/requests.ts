/**
 * What the page sends: the bodies of the POST routes and the query strings of the GET routes.
 * A POST with nothing to say sends an empty JSON object, so every POST has a JSON body.
 */
import { z } from "zod";

import { eventTimeSchema, levelIdSchema, shortIdSchema, yardIdSchema } from "./common.js";
import { playerNameSchema } from "./state.js";

/** `{}`: the body of a POST that carries nothing. */
export const emptyRequestSchema = z.strictObject({});

/** The `:id` in `/api/levels/:id/...`. */
export const levelParamsSchema = z.strictObject({ id: levelIdSchema });

export const playerRequestSchema = z.strictObject({ name: playerNameSchema });

export const brainstormRequestSchema = z.strictObject({
  /** The id of the option chosen. */
  option: shortIdSchema,
  /** The optional one line of reasoning. */
  reason: z.string().max(200).optional(),
});

export const verifyRequestSchema = z.strictObject({
  /** What the learner typed in each answer box, by flag id. */
  flags: z.record(shortIdSchema, z.string().max(200)).default({}),
  /** What the learner chose in each quiz, by quiz id. An interview's questions go here too. */
  quizzes: z
    .record(
      shortIdSchema,
      z.strictObject({
        /** The ids of the options marked: one for `select: one`, any number for `many`. */
        selected: z.array(shortIdSchema),
        reason: z.string().max(500).optional(),
      }),
    )
    .default({}),
});

export const resetRequestSchema = z.strictObject({
  /** Left out or false: only list what would be removed. True: remove it. */
  confirm: z.boolean().default(false),
});

export const worldQuerySchema = z.strictObject({ daemon: yardIdSchema.default("dev") });

export const wsQuerySchema = z.strictObject({
  /** The `time` of the last event the page saw. The server replays what it holds after it. */
  since: eventTimeSchema.optional(),
});

export type PlayerRequest = z.input<typeof playerRequestSchema>;
export type BrainstormRequest = z.input<typeof brainstormRequestSchema>;
export type VerifyRequest = z.input<typeof verifyRequestSchema>;
export type ResetRequest = z.input<typeof resetRequestSchema>;
export type WorldQuery = z.input<typeof worldQuerySchema>;
export type WsQuery = z.input<typeof wsQuerySchema>;
