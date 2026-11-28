/**
 * Setup actions: what the engine does in the yard before the learner starts a level. Each item
 * of `setup` is a mapping with exactly one key, the action, for example `- pull: "alpine:3.24"`.
 * The engine implements them (task P0-07); this file only says what a level may ask for.
 */
import { z } from "zod";

import {
  composeProject,
  createdName,
  knownName,
  pathUnder,
  pinnedImage,
  sentence,
  shortId,
  target,
  wholeNumber,
} from "./fields.js";
import { runSpecSchema } from "./run-spec.js";

const wait = z
  .strictObject({
    container: knownName,
    /** Wait until the container's health check reports this. */
    health: z.enum(["healthy", "unhealthy"]).optional(),
    /** Or wait until this text shows up in the container's logs. */
    log: sentence.optional(),
    /** Setup fails if it has not happened by then. A wait is not a judged time. */
    timeout_seconds: wholeNumber(1, 300),
  })
  .superRefine((value, ctx) => {
    if ((value.health === undefined) === (value.log === undefined)) {
      ctx.addIssue({ code: "custom", message: "waits for exactly one thing: health or log" });
    }
  });

/** One schema for each action, keyed by the action's name. */
const actions = {
  /** Pull an image that `needs.images` lists. */
  pull: pinnedImage,
  /** Start a container, detached. */
  run: runSpecSchema,
  network_create: z.strictObject({ name: createdName, internal: z.boolean().optional() }),
  volume_create: z.strictObject({ name: createdName }),
  /** Run a command inside a container that is up. */
  exec: z.strictObject({ container: knownName, cmd: z.array(z.string()).min(1) }),
  /** Write a file for the learner. `mode` is octal text such as "0755". */
  write_file: z.strictObject({
    path: pathUnder("workspace"),
    content: z.string(),
    mode: z
      .string({ error: 'must be octal text in quotes, like "0755"' })
      .regex(/^0[0-7]{3}$/, 'must be octal text in quotes, like "0755"')
      .optional(),
  }),
  /** Copy a file or a folder of the company's code into the learner's workspace. */
  copy_to_workspace: z.strictObject({ from: pathUnder("services"), to: pathUnder("workspace") }),
  compose_up: z.strictObject({ file: pathUnder("workspace"), project: composeProject }),
  /** Remove objects by exact name: `["container/sp-old", "volume/sp-data"]`. */
  remove: z.array(target(["container", "network", "volume", "image"])).min(1),
  wait,
  /** Make a random value the level can hide (in logs, in a file) and later ask for. */
  plant: z.strictObject({ key: shortId, kind: z.enum(["hex", "booking_id", "word"]) }),
} as const;

export const SETUP_ACTIONS = Object.keys(actions) as readonly SetupActionName[];
export type SetupActionName = keyof typeof actions;

/** `{ pull: "alpine:3.24" }` or `{ run: { name, image, memory, ... } }` and so on. */
export type SetupAction = {
  [Name in SetupActionName]: { [Key in Name]: z.output<(typeof actions)[Name]> };
}[SetupActionName];

function isSetupActionName(name: string): name is SetupActionName {
  return Object.hasOwn(actions, name);
}

/**
 * zod has no union keyed on "the one key of the object", so this picks the action by hand and
 * passes the inner schema's findings on with the action's name in front of their path.
 */
export const setupActionSchema: z.ZodType<SetupAction> = z
  .unknown()
  .transform((value, ctx): SetupAction => {
    const fail = (message: string): never => {
      ctx.issues.push({ code: "custom", message, input: value });
      return z.NEVER;
    };
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return fail('must be a mapping with one key, the action, like { pull: "alpine:3.24" }');
    }
    const keys = Object.keys(value);
    const name = keys[0];
    if (keys.length !== 1 || name === undefined) {
      return fail(`has ${keys.length} keys (${keys.join(", ")}); one item is one action`);
    }
    if (!isSetupActionName(name)) {
      return fail(`unknown setup action "${name}"; one of: ${SETUP_ACTIONS.join(", ")}`);
    }
    const inner: unknown = (value as Record<string, unknown>)[name];
    const result = actions[name].safeParse(inner);
    if (!result.success) {
      for (const issue of result.error.issues) {
        // zod types `input` per kind of issue; here it is only carried along, never read.
        const passedOn = { ...issue, input: inner, path: [name, ...issue.path] };
        ctx.issues.push(passedOn as z.core.$ZodRawIssue);
      }
      return z.NEVER;
    }
    return { [name]: result.data } as SetupAction;
  });
