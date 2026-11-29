import { z } from "zod";

import { count, text } from "./common.js";

/**
 * `GET /health`. It answers 200 whenever the engine itself is up; a yard that is down is said
 * in `yard`, not with an error, so the page can tell "the game is not answering" from "the yard
 * is not running" (design brief, section 5.0).
 */
export const healthSchema = z.strictObject({
  /** The engine loaded its levels and can read and write the progress file. */
  ok: z.boolean(),
  /** The game's own version. */
  version: text,
  /** How many levels were loaded. */
  levels: count,
  /** The dev yard. */
  yard: z.strictObject({
    reachable: z.boolean(),
    /** The Docker Engine version of the yard (`ServerVersion`), or null when it is unreachable. */
    version: text.nullable(),
  }),
});

export type Health = z.output<typeof healthSchema>;
