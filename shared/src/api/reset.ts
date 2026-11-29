import { z } from "zod";

import { levelIdSchema, text } from "./common.js";
import { RESET_KINDS } from "./constants.js";

/**
 * `POST /api/levels/:id/reset`. Without `confirm` it is a plan: nothing is touched and `done`
 * is false. With `confirm` the engine removes exactly what the plan lists, through the guard,
 * runs the setup again and answers the same shape with `done: true`.
 */
export const resetPlanSchema = z.strictObject({
  level: levelIdSchema,
  done: z.boolean(),
  /** What is removed from the yard, by kind and exact name. Never anything the guard refuses. */
  remove: z.array(z.strictObject({ kind: z.enum(RESET_KINDS), name: text })),
  /**
   * Files under `workspace/` that go back to what the level first wrote. The learner's
   * version is not deleted: it is moved beside the file, to `keptAs`.
   */
  restore: z.array(z.strictObject({ path: text, keptAs: text })),
});

export type ResetPlan = z.output<typeof resetPlanSchema>;
