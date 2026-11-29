import { describe, expect, test } from "vitest";

import {
  dockerActionText,
  EVENT_SCRIPT_NAMES,
  EVENT_SCRIPTS,
  VERDICT_FIXTURES,
  VERDICT_KINDS,
  WORLD_BUSY,
  type EventScript,
  type WorldSnapshot,
} from "../../src/index.js";
import { everyWorld, EXAMPLES, objectPaths, withExtraKey } from "./helpers.js";

describe("every recorded example fits its schema", () => {
  test.each(EXAMPLES)("$name parses, and parsing changes nothing", ({ schema, value }) => {
    const result = schema.safeParse(value);
    expect(result.error?.issues ?? []).toEqual([]);
    // Nothing was defaulted or dropped: the fixture is the full shape, as the engine sends it.
    expect(result.data).toEqual(value);
  });

  test("there is an example of each kind the spec asks for", () => {
    const names = EXAMPLES.map((example) => example.name);
    expect(names.filter((name) => name.startsWith("LEVEL_VIEW_FIXTURES"))).toHaveLength(3);
    expect(names.filter((name) => name.startsWith("EVENT_SCRIPTS"))).toHaveLength(3);
    expect(Object.keys(VERDICT_FIXTURES)).toEqual([...VERDICT_KINDS]);
    for (const kind of VERDICT_KINDS) expect(VERDICT_FIXTURES[kind].verdict).toBe(kind);
  });
});

describe("an unknown key is rejected", () => {
  test.each(EXAMPLES)("$name: at the top and at every object inside it", ({ schema, value }) => {
    const paths = objectPaths(value);
    expect(paths.length).toBeGreaterThan(0);
    const accepted = paths.filter((path) => schema.safeParse(withExtraKey(value, path)).success);
    expect(accepted.map((path) => path.join("."))).toEqual([]);
  });

  test("the message names the key", () => {
    const [example] = EXAMPLES;
    const result = example?.schema.safeParse({ ...(example.value as object), colour: "red" });
    expect(result?.error?.issues[0]?.message).toContain('"colour"');
  });
});

describe("the busy yard", () => {
  test("has 12 containers, 4 networks and 6 volumes", () => {
    expect(WORLD_BUSY.containers).toHaveLength(12);
    expect(WORLD_BUSY.networks).toHaveLength(4);
    expect(WORLD_BUSY.volumes).toHaveLength(6);
  });

  test("holds one of every state the map has to draw", () => {
    const states = new Set(WORLD_BUSY.containers.map((item) => item.state));
    expect([...states].sort()).toEqual(["created", "exited", "restarting", "running"]);
    const health = new Set(WORLD_BUSY.containers.map((item) => item.health));
    expect([...health].sort()).toEqual(["healthy", "none", "starting"]);
    expect(WORLD_BUSY.containers.some((item) => item.restartCount > 0)).toBe(true);
    expect(WORLD_BUSY.containers.some((item) => item.memoryLimit === 0)).toBe(true);
    expect(WORLD_BUSY.containers.some((item) => item.networks.length === 2)).toBe(true);
    const ports = WORLD_BUSY.containers.flatMap((item) => item.ports);
    expect(ports.map((port) => port.hostIp).sort()).toEqual(["0.0.0.0", "127.0.0.1"]);
    const mounts = WORLD_BUSY.containers.flatMap((item) => item.mounts);
    expect(mounts.some((mount) => mount.type === "bind" && !mount.rw)).toBe(true);
    expect(WORLD_BUSY.volumes.filter((volume) => volume.anonymous)).toHaveLength(2);
    expect(WORLD_BUSY.volumes.some((volume) => volume.usedBy.length === 0)).toBe(true);
    expect(WORLD_BUSY.images.filter((image) => image.repoTags.length === 0)).toHaveLength(1);
    expect(new Set(WORLD_BUSY.containers.map((item) => item.origin))).toEqual(
      new Set(["learner", "setup"]),
    );
  });
});

/** The rules a snapshot keeps because its parts are read from one yard at one moment. */
function contradictions(world: WorldSnapshot): string[] {
  const found: string[] = [];
  const images = new Set(world.images.map((image) => image.id));
  const networks = new Map(world.networks.map((network) => [network.name, network]));
  const volumes = new Map(world.volumes.map((volume) => [volume.name, volume]));
  const names = world.containers.map((item) => item.name);
  if (new Set(names).size !== names.length) found.push("two containers share a name");
  if (new Set(world.containers.map((item) => item.id)).size !== names.length) {
    found.push("two containers share an id");
  }
  for (const item of world.containers) {
    if (!images.has(item.imageId)) found.push(`${item.name}: its image is not in images`);
    for (const endpoint of item.networks) {
      const network = networks.get(endpoint.name);
      if (network === undefined) {
        found.push(`${item.name}: on a network that is not listed: ${endpoint.name}`);
        continue;
      }
      const member = network.containers.some((entry) => entry.id === item.id);
      const up = item.state === "running" || item.state === "paused";
      if (member !== up) found.push(`${item.name}: member of ${network.name} is ${member}`);
      if (up !== (endpoint.ipAddress !== ""))
        found.push(`${item.name}: address while ${item.state}`);
    }
    for (const mount of item.mounts) {
      if (mount.type !== "volume") continue;
      const volume = volumes.get(mount.name ?? "");
      if (volume === undefined) found.push(`${item.name}: mounts a volume that is not listed`);
      else if (!volume.usedBy.some((user) => user.container === item.name)) {
        found.push(`${volume.name}: does not list ${item.name} as a user`);
      }
    }
    const project = item.labels["com.docker.compose.project"];
    if ((item.compose?.project ?? undefined) !== project) found.push(`${item.name}: compose`);
    if (item.state === "created" && item.startedAt !== null) found.push(`${item.name}: started?`);
    if (item.state !== "running" && item.memoryUsage !== null) found.push(`${item.name}: memory`);
  }
  for (const network of world.networks) {
    for (const member of network.containers) {
      if (!names.includes(member.name)) found.push(`${network.name}: unknown member`);
    }
  }
  const created = world.containers.map((item) => item.createdAt);
  if (created.join() !== [...created].sort().join()) found.push("containers not in created order");
  return found;
}

describe("every world snapshot in the fixtures", () => {
  test.each(everyWorld())("$name agrees with itself", ({ world }) => {
    expect(contradictions(world)).toEqual([]);
  });
});

/** A script's events as `docker events` would name them: "container die sp-first". */
function eventLines(script: EventScript): string[] {
  return script.steps.flatMap(({ message }) =>
    message.type === "docker"
      ? [`${message.event.kind} ${dockerActionText(message.event)} ${message.event.name}`]
      : [],
  );
}

function lastWorld(script: EventScript): WorldSnapshot {
  const last = script.steps.at(-1)?.message;
  if (last?.type !== "world") throw new Error("a script ends with a world");
  return last.snapshot;
}

describe("the three event scripts", () => {
  test("are the three the spec names", () => {
    expect(Object.keys(EVENT_SCRIPTS)).toEqual([...EVENT_SCRIPT_NAMES]);
    for (const name of EVENT_SCRIPT_NAMES) expect(EVENT_SCRIPTS[name].name).toBe(name);
  });

  test.each(Object.values(EVENT_SCRIPTS))(
    "$name: event times follow the script's clock, and a world follows every burst",
    (script) => {
      const events = script.steps.flatMap(({ message }) =>
        message.type === "docker" ? [message.event.time] : [],
      );
      expect(events).toEqual([...events].sort());
      expect(new Set(events).size).toBe(events.length);
      const worlds = script.steps.flatMap(({ message }) =>
        message.type === "world" ? [message.snapshot.takenAt] : [],
      );
      expect(worlds).toEqual([...worlds].sort());
      // Every container an event names is in a snapshot that comes after it.
      script.steps.forEach((step, index) => {
        if (step.message.type !== "docker" || step.message.event.kind !== "container") return;
        const id = step.message.event.id;
        const later = script.steps
          .slice(index)
          .some(
            ({ message }) =>
              message.type === "world" && message.snapshot.containers.some((c) => c.id === id),
          );
        expect(later, `${step.message.event.name} at ${step.atMs} ms`).toBe(true);
      });
    },
  );

  test("first-run: an image is pulled, a container runs and exits with 0", () => {
    const script = EVENT_SCRIPTS["first-run"];
    expect(eventLines(script)).toEqual([
      "image pull alpine:3.24",
      "container create sp-first",
      "network connect bridge",
      "container start sp-first",
      "container die sp-first",
      "network disconnect bridge",
    ]);
    const [only] = lastWorld(script).containers;
    expect(only).toMatchObject({ name: "sp-first", state: "exited", exitCode: 0 });
    expect(only?.finishedAt).not.toBeNull();
  });

  test("oom-restart: killed for memory after ten seconds up, then started again by its policy", () => {
    const script = EVENT_SCRIPTS["oom-restart"];
    expect(eventLines(script)).toEqual([
      "container create sp-ticket-worker",
      "network connect bridge",
      "container start sp-ticket-worker",
      "container oom sp-ticket-worker",
      "container die sp-ticket-worker",
      "network disconnect bridge",
      "network connect bridge",
      "container start sp-ticket-worker",
    ]);
    const at = (line: string) =>
      script.steps.filter(
        ({ message }) =>
          message.type === "docker" && `${message.event.kind} ${message.event.action}` === line,
      );
    const [started] = at("container start");
    const [died] = at("container die");
    // The digest, section 4: a restart policy takes effect only after ten seconds up.
    expect((died?.atMs ?? 0) - (started?.atMs ?? 0)).toBeGreaterThan(10_000);
    expect(died?.message.type === "docker" && died.message.event.attrs["exitCode"]).toBe("137");
    const between = script.steps.flatMap(({ message }) =>
      message.type === "world" ? message.snapshot.containers : [],
    );
    expect(between.some((item) => item.state === "restarting" && item.oomKilled)).toBe(true);
    const [after] = lastWorld(script).containers;
    expect(after).toMatchObject({ state: "running", restartCount: 1, oomKilled: false });
  });

  test("compose-up: three services, one unhealthy and then healthy", () => {
    const script = EVENT_SCRIPTS["compose-up"];
    const lines = eventLines(script);
    expect(lines.filter((line) => line.startsWith("container create"))).toHaveLength(3);
    expect(lines.slice(0, 2)).toEqual([
      "network create seatpakki_default",
      "volume create seatpakki_pgdata",
    ]);
    const api = lines.filter((line) => line.endsWith("seatpakki-search-api-1"));
    expect(api).toEqual([
      "container create seatpakki-search-api-1",
      "container start seatpakki-search-api-1",
      "container health_status: unhealthy seatpakki-search-api-1",
      "container health_status: healthy seatpakki-search-api-1",
    ]);
    // search-api depends on a healthy db, so it starts only after db reports healthy.
    expect(lines.indexOf("container health_status: healthy seatpakki-db-1")).toBeLessThan(
      lines.indexOf("container start seatpakki-search-api-1"),
    );
    const end = lastWorld(script);
    expect(end.containers.map((item) => [item.compose?.service, item.state, item.health])).toEqual([
      ["db", "running", "healthy"],
      ["redis", "running", "none"],
      ["search-api", "running", "healthy"],
    ]);
    expect(end.containers.every((item) => item.compose?.project === "seatpakki")).toBe(true);
    expect(end.networks.map((network) => network.name)).toEqual(["bridge", "seatpakki_default"]);
    expect(end.volumes.map((volume) => volume.name)).toEqual(["seatpakki_pgdata"]);
  });
});
