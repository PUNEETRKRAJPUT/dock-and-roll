/**
 * An event script: a short session in a yard, recorded as the timed list of WebSocket messages
 * the engine would send while it happens. The page's tests run its map over a script and
 * compare with the script's last snapshot; the mock engine replays one in real time.
 */
import { z } from "zod";

import { count, text, yardIdSchema } from "./common.js";
import { EVENT_SCRIPT_NAMES } from "./constants.js";
import { dockerMessageSchema, worldMessageSchema } from "./messages.js";

export const eventScriptSchema = z
  .strictObject({
    name: z.enum(EVENT_SCRIPT_NAMES),
    title: text,
    /** What the learner typed in the game shell to cause all of it. */
    command: text,
    daemon: yardIdSchema,
    /**
     * In time order. The first message is a `world`: the yard before anything happened. The
     * last is a `world` too: where it all ends.
     */
    steps: z
      .array(
        z.strictObject({
          /** Milliseconds after the script starts. */
          atMs: count,
          message: z.discriminatedUnion("type", [dockerMessageSchema, worldMessageSchema]),
        }),
      )
      .min(2),
  })
  .superRefine((script, ctx) => {
    script.steps.forEach((step, index) => {
      const previous = script.steps[index - 1];
      if (previous !== undefined && step.atMs < previous.atMs) {
        ctx.addIssue({
          code: "custom",
          message: "comes before the step above it",
          path: ["steps", index, "atMs"],
        });
      }
      const daemon =
        step.message.type === "world" ? step.message.snapshot.daemon : step.message.event.daemon;
      if (daemon !== script.daemon) {
        ctx.addIssue({
          code: "custom",
          message: `is about the ${daemon} yard, but the script is about ${script.daemon}`,
          path: ["steps", index, "message"],
        });
      }
    });
    for (const index of [0, script.steps.length - 1]) {
      if (script.steps[index]?.message.type !== "world") {
        ctx.addIssue({
          code: "custom",
          message: "a script starts and ends with a world message",
          path: ["steps", index, "message", "type"],
        });
      }
    }
  });

export type EventScript = z.output<typeof eventScriptSchema>;
export type EventScriptStep = EventScript["steps"][number];
