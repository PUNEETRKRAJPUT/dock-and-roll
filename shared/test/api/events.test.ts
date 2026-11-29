import { describe, expect, test } from "vitest";

import {
  dockerActionText,
  dockerEventSchema,
  EVENT_ACTIONS,
  EVENT_KINDS,
  EVENT_SCRIPTS,
  eventScriptSchema,
  serverMessageSchema,
  GAME_STATE_FRESH,
  WORLD_BUSY,
  type DockerEvent,
  type ServerMessage,
} from "../../src/index.js";

/**
 * The actions the `docker events` reference lists for each object type, copied from
 * https://docs.docker.com/reference/cli/docker/system/events/ on 2026-11-29.
 */
const REFERENCE = {
  container: [
    "attach",
    "commit",
    "copy",
    "create",
    "destroy",
    "detach",
    "die",
    "exec_create",
    "exec_detach",
    "exec_die",
    "exec_start",
    "export",
    "health_status",
    "kill",
    "oom",
    "pause",
    "rename",
    "resize",
    "restart",
    "start",
    "stop",
    "top",
    "unpause",
    "update",
  ],
  image: ["delete", "import", "load", "pull", "push", "save", "tag", "untag"],
  network: ["create", "connect", "destroy", "disconnect", "remove"],
  volume: ["create", "destroy", "mount", "unmount"],
} as const;

const die: DockerEvent = {
  time: "2026-11-29T04:12:07.461876391Z",
  daemon: "dev",
  kind: "container",
  action: "die",
  id: "0fdb48addc82871eb34eb23a847cfd033dedd1a0a37bef2e6d9eb3870fc7ff37",
  name: "test",
  attrs: { exitCode: "143", image: "alpine:latest", name: "test" },
};

describe("a Docker event", () => {
  test("every action the engine passes on is one the docker events reference lists for its kind", () => {
    expect(Object.keys(EVENT_ACTIONS)).toEqual([...EVENT_KINDS]);
    for (const kind of EVENT_KINDS) {
      const known: readonly string[] = REFERENCE[kind];
      expect(EVENT_ACTIONS[kind].filter((action) => !known.includes(action))).toEqual([]);
    }
  });

  test("the reference page's own example parses", () => {
    expect(dockerEventSchema.safeParse(die).error?.issues ?? []).toEqual([]);
  });

  test("an action that belongs to another kind is rejected", () => {
    expect(dockerEventSchema.safeParse({ ...die, kind: "network" }).success).toBe(false);
    expect(dockerEventSchema.safeParse({ ...die, action: "connect" }).success).toBe(false);
    expect(dockerEventSchema.safeParse({ ...die, kind: "daemon", action: "reload" }).success).toBe(
      false,
    );
  });

  test("an action the map has no picture for is not part of the contract", () => {
    for (const action of ["attach", "resize", "exec_create", "top"]) {
      expect(dockerEventSchema.safeParse({ ...die, action }).success).toBe(false);
    }
  });

  test("attributes are text, as Docker sends them", () => {
    const numeric = { ...die, attrs: { ...die.attrs, exitCode: 143 } };
    expect(dockerEventSchema.safeParse(numeric).success).toBe(false);
  });

  test("the time is UTC with all nine digits of a second, so that text order is time order", () => {
    expect(dockerEventSchema.safeParse(die).success).toBe(true);
    const others = [
      "2026-11-29T04:12:07Z",
      "2026-11-29T04:12:07.4Z",
      "2026-11-29T09:42:07.461876391+05:30",
      "1764389527",
    ];
    for (const time of others) {
      expect(dockerEventSchema.safeParse({ ...die, time }).success).toBe(false);
    }
  });

  test("health_status says which status in detail; other actions have no detail", () => {
    const health = { ...die, action: "health_status", attrs: { image: "x", name: "test" } };
    expect(dockerEventSchema.safeParse(health).success).toBe(false);
    expect(dockerEventSchema.safeParse({ ...health, detail: "healthy" }).success).toBe(true);
    expect(dockerEventSchema.safeParse({ ...die, detail: "healthy" }).success).toBe(false);
    const exec = { ...die, action: "exec_start", detail: "sh -c ls" };
    expect(dockerEventSchema.safeParse(exec).success).toBe(true);
  });

  test("dockerActionText writes the action the way docker events prints it", () => {
    expect(dockerActionText(die)).toBe("die");
    expect(dockerActionText({ action: "health_status", detail: "unhealthy" })).toBe(
      "health_status: unhealthy",
    );
    expect(dockerActionText({ action: "exec_start", detail: "sh" })).toBe("exec_start: sh");
  });
});

describe("the WebSocket messages", () => {
  const messages: ServerMessage[] = [
    { type: "hello", version: "0.1.0", time: die.time, daemons: ["dev"] },
    { type: "docker", event: die, duringCheck: false },
    { type: "world", snapshot: WORLD_BUSY },
    { type: "pull", daemon: "dev", image: "alpine:3.24", percent: 40 },
    { type: "progress", state: GAME_STATE_FRESH },
  ];

  test.each(messages)("$type parses", (message) => {
    expect(serverMessageSchema.safeParse(message).error?.issues ?? []).toEqual([]);
  });

  test("the union is the five the spec names", () => {
    expect(messages.map((message) => message.type)).toEqual([
      "hello",
      "docker",
      "world",
      "pull",
      "progress",
    ]);
    expect(serverMessageSchema.safeParse({ type: "ping" }).success).toBe(false);
  });

  test("a pull is a whole percentage from 0 to 100", () => {
    const pull = { type: "pull", daemon: "dev", image: "alpine:3.24" };
    for (const percent of [0, 100]) {
      expect(serverMessageSchema.safeParse({ ...pull, percent }).success).toBe(true);
    }
    for (const percent of [-1, 40.5, 101]) {
      expect(serverMessageSchema.safeParse({ ...pull, percent }).success).toBe(false);
    }
  });
});

describe("an event script", () => {
  const script = EVENT_SCRIPTS["first-run"];

  test("must be in time order", () => {
    const steps = [...script.steps];
    [steps[1], steps[2]] = [steps[2] as (typeof steps)[number], steps[1] as (typeof steps)[number]];
    const result = eventScriptSchema.safeParse({ ...script, steps });
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "comes before the step above it",
    );
  });

  test("must start and end with a world", () => {
    const result = eventScriptSchema.safeParse({ ...script, steps: script.steps.slice(1) });
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "a script starts and ends with a world message",
    );
  });

  test("must be about one yard", () => {
    const result = eventScriptSchema.safeParse({ ...script, daemon: "prod" });
    expect(result.success).toBe(false);
  });
});
