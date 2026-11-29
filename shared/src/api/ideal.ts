import { z } from "zod";

import { levelIdSchema, text } from "./common.js";

/**
 * `GET /api/levels/:id/ideal`: the reference answer. It is answered only once the level's
 * `idealUnlocked` is true; before that the engine answers `ideal_locked`.
 */
export const idealSchema = z.strictObject({
  level: levelIdSchema,
  /** The level's `ideal`: the answer and why, as Markdown. */
  markdown: text,
  /** The level's `ideal_files`, each beside what the learner has at that path. */
  files: z.array(
    z.strictObject({
      /** Under `workspace/`. */
      path: text,
      content: z.string(),
      /** The learner's own file as it is now, for the line-by-line diff. Null: they have none. */
      yours: z.string().nullable(),
    }),
  ),
});

export type Ideal = z.output<typeof idealSchema>;
