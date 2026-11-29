/**
 * One event from a yard, as the gateway's `events()` yields it and the `docker` WebSocket
 * message carries it.
 *
 * Docker's own message is `{ Type, Action, Actor: { ID, Attributes }, time, timeNano }`. The
 * engine passes on four kinds and the actions the yard map has a picture for, and renames the
 * envelope: `Type` is `kind`, `Actor.ID` is `id`, `Actor.Attributes` is `attrs`. What is inside
 * `attrs` is Docker's, key for key: `image`, `name`, `exitCode`, `signal`, `container`, and so on.
 */
import { z } from "zod";

import { eventTimeSchema, stringMap, text, yardIdSchema } from "./common.js";
import { ACTIONS_WITH_DETAIL, EVENT_ACTIONS } from "./constants.js";

const base = {
  /** From `timeNano`: when the yard says it happened, to the nanosecond, all nine digits. */
  time: eventTimeSchema,
  daemon: yardIdSchema,
  /**
   * `Actor.ID`. A container's or a network's 64-character id; a volume's name; for an image
   * whatever Docker gives, a reference or an id.
   */
  id: text,
  /**
   * What a person calls the object: the container's name, the network's name, the volume's
   * name, the image reference. The engine takes it from `attrs.name` where Docker sends one.
   */
  name: text,
  /** `Actor.Attributes`, untouched. A container's labels arrive here too. */
  attrs: stringMap,
  /**
   * What Docker writes after the action and a colon, for the two actions that have it:
   * `healthy` or `unhealthy` for `health_status`, the command for `exec_start`.
   */
  detail: text.optional(),
};

export const dockerEventSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      ...base,
      kind: z.literal("container"),
      action: z.enum(EVENT_ACTIONS.container),
    }),
    z.strictObject({ ...base, kind: z.literal("image"), action: z.enum(EVENT_ACTIONS.image) }),
    z.strictObject({ ...base, kind: z.literal("network"), action: z.enum(EVENT_ACTIONS.network) }),
    z.strictObject({ ...base, kind: z.literal("volume"), action: z.enum(EVENT_ACTIONS.volume) }),
  ])
  .superRefine((event, ctx) => {
    const takesDetail =
      event.kind === "container" && ACTIONS_WITH_DETAIL.some((action) => action === event.action);
    if (event.detail !== undefined && !takesDetail) {
      ctx.addIssue({
        code: "custom",
        message: `${event.kind} ${event.action} has no detail; only ${ACTIONS_WITH_DETAIL.join(" and ")} do`,
        path: ["detail"],
      });
    }
    if (event.kind === "container" && event.action === "health_status" && !event.detail) {
      ctx.addIssue({
        code: "custom",
        message: "a health_status event says which status in detail",
        path: ["detail"],
      });
    }
  });

export type DockerEvent = z.output<typeof dockerEventSchema>;
