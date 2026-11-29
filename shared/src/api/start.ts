import { z } from "zod";

import { SETUP_ACTIONS } from "../level/setup.js";
import { levelIdSchema, text } from "./common.js";

/**
 * `POST /api/levels/:id/start`: what the engine did to get the level ready. Starting a level
 * twice is allowed and leaves one of everything; the second answer says what was already there.
 */
export const startResultSchema = z.strictObject({
  level: levelIdSchema,
  /** The images of `needs.images`: the ones pulled just now, and the ones the yard already had. */
  images: z.strictObject({ pulled: z.array(text), present: z.array(text) }),
  /** The setup actions that ran, in order, each with one plain line on what it did. */
  steps: z.array(z.strictObject({ action: z.enum(SETUP_ACTIONS), summary: text })),
  /** Paths under `workspace/`. */
  files: z.strictObject({
    /** Written or copied in by this start. */
    written: z.array(text),
    /** Left exactly as they were, because they are the learner's: "kept: yours". */
    kept: z.array(text),
  }),
});

export type StartResult = z.output<typeof startResultSchema>;
