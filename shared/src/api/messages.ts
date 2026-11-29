/**
 * What the engine sends down the WebSocket at `/ws`. The page sends nothing: everything it
 * wants done goes over HTTP.
 *
 * On connect the server sends `hello`, then (if the page asked with `?since=`) the `docker`
 * messages it still holds that are newer than that time, oldest first, then one `world` for the
 * dev yard, then whatever happens.
 */
import { z } from "zod";

import { text, timeSchema, yardIdSchema } from "./common.js";
import { dockerEventSchema } from "./events.js";
import { gameStateSchema } from "./state.js";
import { worldSnapshotSchema } from "./world.js";

/** The first message on every connection. */
export const helloMessageSchema = z.strictObject({
  type: z.literal("hello"),
  /** The game's version, as in `/health`. */
  version: text,
  /** The engine's clock, so the page can count from an event's time without trusting its own. */
  time: timeSchema,
  /** The yards this engine is watching. */
  daemons: z.array(yardIdSchema).min(1),
});

/** Something happened in a yard. */
export const dockerMessageSchema = z.strictObject({
  type: z.literal("docker"),
  /** Which yard is in `event.daemon`. */
  event: dockerEventSchema,
  /** True when the engine caused it while judging, so the event list can tag it CHECK. */
  duringCheck: z.boolean(),
});

/** The yard's new state, sent a moment after the events that changed it (debounced). */
export const worldMessageSchema = z.strictObject({
  type: z.literal("world"),
  snapshot: worldSnapshotSchema,
});

/** The engine is pulling an image a level needs. */
export const pullMessageSchema = z.strictObject({
  type: z.literal("pull"),
  daemon: yardIdSchema,
  image: text,
  /** 0 to 100, over all the image's layers. 100 is sent once, when the pull is complete. */
  percent: z.number().int().min(0).max(100),
});

/** The learner's progress changed: a level was started or judged, a hint taken, a name set. */
export const progressMessageSchema = z.strictObject({
  type: z.literal("progress"),
  /** The whole new state, so the page never has to ask for it again. */
  state: gameStateSchema,
});

export const serverMessageSchema = z.discriminatedUnion("type", [
  helloMessageSchema,
  dockerMessageSchema,
  worldMessageSchema,
  pullMessageSchema,
  progressMessageSchema,
]);

export type HelloMessage = z.output<typeof helloMessageSchema>;
export type DockerMessage = z.output<typeof dockerMessageSchema>;
export type WorldMessage = z.output<typeof worldMessageSchema>;
export type PullMessage = z.output<typeof pullMessageSchema>;
export type ProgressMessage = z.output<typeof progressMessageSchema>;
export type ServerMessage = z.output<typeof serverMessageSchema>;
