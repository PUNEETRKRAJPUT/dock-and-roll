/**
 * The one shape of every answer that is not a success: `{ error: { code, message } }`, sent
 * with the HTTP status that `API_ERROR_STATUS` gives for the code.
 */
import { z } from "zod";

import { text } from "./common.js";
import { API_ERROR_CODES, type ApiErrorCode } from "./constants.js";

export const apiErrorSchema = z.strictObject({
  error: z.strictObject({
    /** What the page switches on. */
    code: z.enum(API_ERROR_CODES),
    /** One plain sentence for the learner: what happened. The page adds what to do. */
    message: text,
  }),
});

export type ApiError = z.output<typeof apiErrorSchema>;

export function apiError(code: ApiErrorCode, message: string): ApiError {
  return { error: { code, message } };
}
