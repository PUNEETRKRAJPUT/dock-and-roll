/**
 * Three short sessions in the dev yard, as the engine would send them over the WebSocket:
 * `docker` messages for the events and `world` messages for the state after them.
 *
 * Written by hand from the Engine API reference and the `docker events` reference; no daemon
 * was run. The order create, network connect, start and the order kill, die, network
 * disconnect, stop are the reference page's own example. Everything else about order and
 * timing here is believable, not verified: see docs/handoffs/P0-07a.md.
 */
import type { EventScriptName } from "../constants.js";
import type { DockerEvent } from "../events.js";
import type { EventScript, EventScriptStep } from "../script.js";
import type { WorldContainer } from "../world.js";
import {
  container,
  containerId,
  DEFAULT_BRIDGE,
  FIXTURE_T0,
  image,
  MIB,
  networkId,
  snapshot,
  stamp,
  volumeMount,
  type WorldParts,
} from "./build.js";

/** The part of an event that differs from one to the next; the recorder adds time and yard. */
type EventSeed = DockerEvent extends infer Event
  ? Event extends DockerEvent
    ? Omit<Event, "time" | "daemon">
    : never
  : never;

/**
 * The clock of one replay: it starts at `base` and runs `speed` times as fast as the session
 * that was written down, so a script played ten times faster is a session that was ten times
 * shorter, with every time inside it to match.
 */
interface Clock {
  /** The time `ms` milliseconds into the session as it was written. */
  readonly at: (ms: number) => string;
  /** How long after the start of the replay that is, in milliseconds. */
  readonly after: (ms: number) => number;
}

function clockFor(base: number, speed: number): Clock {
  return {
    at: (ms) => stamp(base, ms / speed),
    after: (ms) => Math.round(ms / speed),
  };
}

/** Collects a script's steps, stamping each with its time. */
function recorder(clock: Clock) {
  const steps: EventScriptStep[] = [];
  return {
    steps,
    event(ms: number, seed: EventSeed) {
      const event = { ...seed, time: clock.at(ms), daemon: "dev" } as DockerEvent;
      steps.push({
        atMs: clock.after(ms),
        message: { type: "docker", event, duringCheck: false },
      });
    },
    world(ms: number, parts: WorldParts) {
      const world = snapshot("dev", clock.at(ms), parts);
      steps.push({ atMs: clock.after(ms), message: { type: "world", snapshot: world } });
    },
  };
}

/** The three events every container has, with the attributes Docker gives them. */
function containerEvent(
  action: "create" | "start" | "die" | "oom",
  item: Pick<WorldContainer, "name" | "image" | "labels">,
  more: Readonly<Record<string, string>> = {},
): EventSeed {
  return {
    kind: "container",
    action,
    id: containerId(item.name),
    name: item.name,
    attrs: { ...item.labels, ...more, image: item.image, name: item.name },
  };
}

function networkEvent(
  action: "connect" | "disconnect",
  network: string,
  containerName: string,
): EventSeed {
  return {
    kind: "network",
    action,
    id: networkId(network),
    name: network,
    attrs: { container: containerId(containerName), name: network, type: "bridge" },
  };
}

// ---- 1. a first container that runs and exits ----------------------------------------------

function firstRun(clock: Clock): EventScript {
  const { at } = clock;
  const record = recorder(clock);
  const alpine = image({ tag: "alpine:3.24", sizeMb: 8.6, layers: 1, ageDays: 21, pulled: true });
  const first = container({
    name: "sp-first",
    image: "alpine:3.24",
    imageId: alpine.id,
    createdAt: at(2710),
    command: ["echo", "Namaste, SeatPakki"],
    networks: [{ name: "bridge", ipAddress: "" }],
  });
  const yard = { networks: [DEFAULT_BRIDGE], volumes: [] };

  record.world(0, { ...yard, images: [], containers: [] });
  // The image is not in the yard yet, so the run begins with a pull.
  record.event(2450, {
    kind: "image",
    action: "pull",
    id: "alpine:3.24",
    name: "alpine:3.24",
    attrs: { name: "alpine" },
  });
  record.world(2600, { ...yard, images: [alpine], containers: [] });
  record.event(2710, containerEvent("create", first));
  record.event(2790, networkEvent("connect", "bridge", "sp-first"));
  record.event(2890, containerEvent("start", first));
  record.world(2960, {
    ...yard,
    images: [alpine],
    containers: [
      {
        ...first,
        startedAt: at(2890),
        networks: [{ name: "bridge", ipAddress: "172.17.0.2" }],
        memoryUsage: 1 * MIB,
      },
    ],
  });
  record.event(3010, containerEvent("die", first, { exitCode: "0" }));
  record.event(3080, networkEvent("disconnect", "bridge", "sp-first"));
  record.world(3230, {
    ...yard,
    images: [alpine],
    containers: [{ ...first, state: "exited", startedAt: at(2890), finishedAt: at(3010) }],
  });

  return {
    name: "first-run",
    title: "A first container runs, prints one line and exits",
    command: 'docker run --name sp-first alpine:3.24 echo "Namaste, SeatPakki"',
    daemon: "dev",
    steps: record.steps,
  };
}

// ---- 2. killed for memory, restarted by its policy -----------------------------------------

function oomRestart(clock: Clock): EventScript {
  const { at } = clock;
  const record = recorder(clock);
  const worker = image({ tag: "sp/ticket-worker:1", sizeMb: 148, layers: 11, ageDays: 1 });
  const first = container({
    name: "sp-ticket-worker",
    image: "sp/ticket-worker:1",
    imageId: worker.id,
    createdAt: at(180),
    startedAt: at(420),
    command: ["python", "worker.py"],
    restartPolicy: "on-failure",
    networks: [{ name: "bridge", ipAddress: "172.17.0.2" }],
    memoryLimit: 64 * MIB,
    envCount: 4,
  });
  const yard = { images: [worker], networks: [DEFAULT_BRIDGE], volumes: [] };
  const running = (usedMib: number, more: Partial<WorldContainer> = {}) => ({
    ...yard,
    containers: [{ ...first, memoryUsage: usedMib * MIB, ...more }],
  });

  record.world(0, { ...yard, containers: [] });
  record.event(180, containerEvent("create", first));
  record.event(250, networkEvent("connect", "bridge", first.name));
  record.event(420, containerEvent("start", first));
  record.world(580, running(18));
  // Memory figures are refreshed about every five seconds; the job's queue keeps growing.
  record.world(5600, running(41));
  record.world(10_600, running(60));
  record.event(13_840, containerEvent("oom", first));
  record.event(13_870, containerEvent("die", first, { exitCode: "137" }));
  record.event(13_930, networkEvent("disconnect", "bridge", first.name));
  record.world(14_020, {
    ...yard,
    containers: [
      {
        ...first,
        state: "restarting",
        exitCode: 137,
        oomKilled: true,
        finishedAt: at(13_870),
        networks: [{ name: "bridge", ipAddress: "" }],
      },
    ],
  });
  // It had been up for more than ten seconds, so the restart policy applies.
  record.event(14_060, networkEvent("connect", "bridge", first.name));
  record.event(14_180, containerEvent("start", first));
  record.world(
    14_340,
    running(17, {
      exitCode: 137,
      restartCount: 1,
      startedAt: at(14_180),
      finishedAt: at(13_870),
    }),
  );

  return {
    name: "oom-restart",
    title: "A container is killed for memory and its restart policy starts it again",
    command:
      "docker run -d --name sp-ticket-worker --memory 64m --restart on-failure sp/ticket-worker:1",
    daemon: "dev",
    steps: record.steps,
  };
}

// ---- 3. a Compose project of three services comes up ---------------------------------------

function composeUp(clock: Clock): EventScript {
  const { at } = clock;
  const record = recorder(clock);
  const postgres = image({ tag: "postgres:18", sizeMb: 438, layers: 14, ageDays: 9, pulled: true });
  const redis = image({ tag: "redis:8", sizeMb: 131, layers: 8, ageDays: 12, pulled: true });
  const searchApi = image({ tag: "sp/search-api:2", sizeMb: 182, layers: 9, ageDays: 0 });
  const network = "seatpakki_default";
  const pgdata = "seatpakki_pgdata";
  const projectLabel = { "com.docker.compose.project": "seatpakki" };

  const service = (
    name: string,
    seed: Pick<WorldContainer, "image" | "imageId" | "createdAt" | "command"> &
      Partial<WorldContainer>,
  ) =>
    container({
      name: `seatpakki-${name}-1`,
      state: "created",
      startedAt: null,
      networks: [{ name: network, ipAddress: "" }],
      labels: { ...projectLabel, "com.docker.compose.service": name },
      compose: { project: "seatpakki", service: name },
      ...seed,
    });
  const db = service("db", {
    image: "postgres:18",
    imageId: postgres.id,
    createdAt: at(640),
    command: ["docker-entrypoint.sh", "postgres"],
    mounts: [volumeMount(pgdata, "/var/lib/postgresql")],
    memoryLimit: 256 * MIB,
    envCount: 5,
  });
  const cache = service("redis", {
    image: "redis:8",
    imageId: redis.id,
    createdAt: at(700),
    command: ["docker-entrypoint.sh", "redis-server"],
    memoryLimit: 64 * MIB,
    envCount: 3,
  });
  const api = service("search-api", {
    image: "sp/search-api:2",
    imageId: searchApi.id,
    createdAt: at(770),
    command: ["node", "src/server.js"],
    ports: [{ containerPort: 3000, protocol: "tcp", hostIp: "127.0.0.1", hostPort: 8080 }],
    memoryLimit: 256 * MIB,
    user: "node",
    envCount: 6,
  });

  const images = [postgres, redis, searchApi];
  const made = {
    images,
    networks: [DEFAULT_BRIDGE, { name: network, labels: projectLabel }],
    volumes: [{ name: pgdata, labels: projectLabel }],
  };
  const up = (item: WorldContainer, ip: string, startedMs: number, more: Partial<WorldContainer>) =>
    ({
      ...item,
      state: "running",
      startedAt: at(startedMs),
      networks: [{ name: network, ipAddress: ip }],
      ...more,
    }) satisfies WorldContainer;
  const dbUp = (more: Partial<WorldContainer>) => up(db, "172.18.0.2", 1010, more);
  const cacheUp = up(cache, "172.18.0.3", 1180, { memoryUsage: 9 * MIB });
  const apiUp = (more: Partial<WorldContainer>) => up(api, "172.18.0.4", 6650, more);
  const health = (item: WorldContainer, detail: "healthy" | "unhealthy"): EventSeed => ({
    kind: "container",
    action: "health_status",
    detail,
    id: item.id,
    name: item.name,
    attrs: { ...item.labels, image: item.image, name: item.name },
  });

  record.world(0, { images, networks: [DEFAULT_BRIDGE], volumes: [], containers: [] });
  record.event(310, {
    kind: "network",
    action: "create",
    id: networkId(network),
    name: network,
    attrs: { name: network, type: "bridge" },
  });
  record.event(390, {
    kind: "volume",
    action: "create",
    id: pgdata,
    name: pgdata,
    attrs: { driver: "local" },
  });
  record.world(520, { ...made, containers: [] });
  record.event(640, containerEvent("create", db));
  record.event(700, containerEvent("create", cache));
  record.event(770, containerEvent("create", api));
  record.event(850, networkEvent("connect", network, db.name));
  record.event(870, {
    kind: "volume",
    action: "mount",
    id: pgdata,
    name: pgdata,
    attrs: {
      container: db.id,
      destination: "/var/lib/postgresql",
      driver: "local",
      propagation: "rprivate",
      "read/write": "true",
    },
  });
  record.event(1010, containerEvent("start", db));
  record.event(1040, networkEvent("connect", network, cache.name));
  record.event(1180, containerEvent("start", cache));
  // search-api waits: it depends on db with `condition: service_healthy`.
  record.world(1330, {
    ...made,
    containers: [dbUp({ health: "starting", memoryUsage: 47 * MIB }), cacheUp, api],
  });
  record.event(6240, health(db, "healthy"));
  record.world(6400, {
    ...made,
    containers: [dbUp({ health: "healthy", memoryUsage: 96 * MIB }), cacheUp, api],
  });
  record.event(6480, networkEvent("connect", network, api.name));
  record.event(6650, containerEvent("start", api));
  record.world(6810, {
    ...made,
    containers: [
      dbUp({ health: "healthy", memoryUsage: 96 * MIB }),
      cacheUp,
      apiUp({ health: "starting", memoryUsage: 38 * MIB }),
    ],
  });
  // Its health check has no start period, and the first probes come before it is listening.
  record.event(12_700, health(api, "unhealthy"));
  record.world(12_860, {
    ...made,
    containers: [
      dbUp({ health: "healthy", memoryUsage: 101 * MIB }),
      cacheUp,
      apiUp({ health: "unhealthy", memoryUsage: 112 * MIB }),
    ],
  });
  record.event(16_750, health(api, "healthy"));
  record.world(16_910, {
    ...made,
    containers: [
      dbUp({ health: "healthy", memoryUsage: 101 * MIB }),
      cacheUp,
      apiUp({ health: "healthy", memoryUsage: 124 * MIB }),
    ],
  });

  return {
    name: "compose-up",
    title: "A Compose project of three services comes up; one is unhealthy before it is healthy",
    command: "docker compose up -d",
    daemon: "dev",
    steps: record.steps,
  };
}

const BUILDERS: Readonly<Record<EventScriptName, (clock: Clock) => EventScript>> = {
  "first-run": firstRun,
  "oom-restart": oomRestart,
  "compose-up": composeUp,
};

/**
 * A script whose times start at `startAt` (milliseconds since 1970). The mock engine replays
 * with the present moment, so the clocks the page starts from an event's time count from now.
 * `speed` above 1 gives the same session, shorter: 10 is ten times as fast.
 */
export function buildEventScript(name: EventScriptName, startAt: number, speed = 1): EventScript {
  return BUILDERS[name](clockFor(startAt, speed));
}

/** The three scripts as recorded, at a fixed time and in real time, for tests. */
export const EVENT_SCRIPTS: Readonly<Record<EventScriptName, EventScript>> = {
  "first-run": /* @__PURE__ */ buildEventScript("first-run", FIXTURE_T0),
  "oom-restart": /* @__PURE__ */ buildEventScript("oom-restart", FIXTURE_T0),
  "compose-up": /* @__PURE__ */ buildEventScript("compose-up", FIXTURE_T0),
};
