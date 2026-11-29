/**
 * Walks a running mock engine the way the page will: every route of the contract's table, the
 * refusals a page must have words for, and the WebSocket while a script is replayed. Every
 * answer is parsed with the schema the contract gives its route. Prints one line for each
 * thing it verified; exits 1 at the first thing that does not hold.
 *
 *   node --conditions=dnr-source --import tsx engine/mock/probe.ts --url http://127.0.0.1:24301
 *
 * It expects a mock engine that has just been started: it plays the whole game once.
 */
import { parseArgs } from "node:util";

import {
  API_ERROR_STATUS,
  API_ROUTES,
  type ApiErrorCode,
  apiErrorSchema,
  apiPath,
  type ApiResponse,
  type ApiRouteName,
  dockerActionText,
  EVENT_SCRIPT_NAMES,
  EVENT_SCRIPTS,
  type EventScriptName,
  type ServerMessage,
  serverMessageSchema,
  type WorldSnapshot,
} from "@dnr/shared";
import { type RawData, WebSocket } from "ws";

import { mockPlayResultSchema } from "./app.js";

const { values } = parseArgs({
  options: { url: { type: "string" }, speed: { type: "string" } },
  strict: true,
});
const base = values.url ?? "http://127.0.0.1:24300";
/** How much faster than real time the two long scripts are replayed, so the check stays short. */
const fast = Number(values.speed ?? 20);

class ProbeError extends Error {}

function must(holds: boolean, what: string): asserts holds {
  if (!holds) throw new ProbeError(what);
}

const ok = (what: string) => console.log(`ok    ${what}`);
const covered = new Set<ApiRouteName>();

type HttpRouteName = Exclude<ApiRouteName, "ws">;

interface Call {
  readonly params?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string>>;
  readonly body?: unknown;
}

async function send(name: HttpRouteName, call: Call): Promise<Response> {
  const route = API_ROUTES[name];
  const path = apiPath(name, (call.params ?? {}) as never, call.query);
  return fetch(`${base}${path}`, {
    method: route.method,
    ...(route.method === "POST"
      ? {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(call.body ?? {}),
        }
      : {}),
  });
}

/** Calls a route and holds its 200 answer to the route's response schema. */
async function call<Name extends HttpRouteName>(
  name: Name,
  input: Call = {},
): Promise<ApiResponse<Name>> {
  const response = await send(name, input);
  const body: unknown = await response.json();
  must(response.status === 200, `${name} answered ${response.status}: ${JSON.stringify(body)}`);
  const parsed = API_ROUTES[name].response.safeParse(body);
  must(parsed.success, `${name}: its schema rejects the answer: ${parsed.error?.message}`);
  covered.add(name);
  return parsed.data as ApiResponse<Name>;
}

/** Calls a route that must refuse, and holds the refusal to `ApiError` and to its status. */
async function refused(name: HttpRouteName, input: Call, code: ApiErrorCode): Promise<void> {
  const response = await send(name, input);
  const parsed = apiErrorSchema.safeParse(await response.json());
  must(parsed.success, `${name}: a refusal must be an ApiError`);
  const got = parsed.data.error.code;
  must(got === code, `${name}: expected the error ${code}, got ${got}`);
  must(
    response.status === API_ERROR_STATUS[code],
    `${name}: ${code} must come with status ${API_ERROR_STATUS[code]}, not ${response.status}`,
  );
}

// ---- the WebSocket ------------------------------------------------------------------------

interface Listener {
  readonly messages: ServerMessage[];
  /** Resolves when `count` messages have arrived in all; rejects after `withinMs`. */
  until(count: number, withinMs: number): Promise<void>;
  close(): void;
}

/** A text frame arrives as bytes, in one piece or in several. */
function textOf(data: RawData): string {
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return Buffer.isBuffer(data) ? data.toString("utf8") : Buffer.from(data).toString("utf8");
}

function listen(query: Readonly<Record<string, string>> = {}): Promise<Listener> {
  const url = `${base.replace(/^http/, "ws")}${apiPath("ws", {}, query)}`;
  const socket = new WebSocket(url);
  const messages: ServerMessage[] = [];
  let wake = () => {};
  let broken: string | undefined;
  socket.on("message", (data) => {
    // The page parses every message with the contract's union; so does the probe.
    const parsed = serverMessageSchema.safeParse(JSON.parse(textOf(data)));
    if (parsed.success) messages.push(parsed.data);
    else broken = `a WebSocket message does not fit the contract: ${parsed.error.message}`;
    wake();
  });
  const listener: Listener = {
    messages,
    until(count, withinMs) {
      return new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new ProbeError(`only ${messages.length} of ${count} messages in ${withinMs} ms`));
        }, withinMs);
        wake = () => {
          if (broken !== undefined) {
            clearTimeout(timer);
            reject(new ProbeError(broken));
          } else if (messages.length >= count) {
            clearTimeout(timer);
            resolve();
          }
        };
        wake();
      });
    },
    close: () => socket.close(),
  };
  return new Promise((resolve, reject) => {
    socket.once("open", () => resolve(listener));
    socket.once("error", (error) => reject(new ProbeError(`WebSocket: ${error.message}`)));
  });
}

/** An event without its time: what must be the same in the recorded script and its replay. */
function eventLine(message: ServerMessage): string {
  if (message.type !== "docker") return message.type;
  const { event } = message;
  const attrs = Object.entries(event.attrs).sort().join(";");
  return `${event.kind} ${dockerActionText(event)} ${event.name} ${event.id} [${attrs}]`;
}

/** A world without its times: who is in the yard and in what state. */
function worldLine(world: WorldSnapshot): string {
  return JSON.stringify({
    containers: world.containers.map((item) => [
      item.name,
      item.state,
      item.health,
      item.exitCode,
      item.restartCount,
      item.oomKilled,
    ]),
    networks: world.networks.map((network) => [network.name, network.containers.length]),
    volumes: world.volumes.map((volume) => [volume.name, volume.usedBy.length]),
    images: world.images.map((image) => image.repoTags),
  });
}

// ---- the walk -----------------------------------------------------------------------------

async function routes(): Promise<void> {
  const health = await call("health");
  must(health.ok && health.yard.reachable, "the mock's yard must be reachable at the start");
  const fresh = await call("state");
  must(fresh.player.name === null, "the probe needs a mock engine that was just started");
  const levels = fresh.chapters.flatMap((chapter) => chapter.levels);
  must(levels.length === health.levels, "/health and /api/state must count the same levels");
  must(levels.length >= 2, "the probe needs at least two levels");

  const named = await call("player", { body: { name: "Asha" } });
  must(named.player.name === "Asha", "POST /api/player must set the name");
  await refused("player", { body: { name: "Asha" } }, "name_already_set");
  await refused("player", { body: { name: "x" } }, "bad_request");
  ok("2  /health, /api/state and /api/player answer Health and GameState; the name is set once");

  const last = levels.at(-1)?.id ?? "";
  await refused("level", { params: { id: last } }, "level_locked");
  await refused("level", { params: { id: "ch9-99-yahan-kuch-nahi" } }, "not_found");
  await refused("level", { params: { id: "not a level id" } }, "bad_request");
  await refused("levelStart", { params: { id: last } }, "level_locked");
  ok("2  a locked level, an unknown level and a bad id are refused as ApiError with their status");

  let checklist = 0;
  for (const { id } of levels) {
    const params = { id };
    const view = await call("level", { params });
    must(view.status === "open", `${id} must be open when the level before it is passed`);
    await refused("levelHint", { params }, "level_not_started");
    await refused("levelVerify", { params }, "level_not_started");
    await refused("levelReset", { params }, "level_not_started");

    const first = await call("levelStart", { params });
    const again = await call("levelStart", { params });
    must(
      first.images.pulled.join() === again.images.present.join() &&
        again.images.pulled.length === 0,
      `${id}: a second start pulls nothing`,
    );
    must(again.files.written.length === 0, `${id}: a second start overwrites no file`);

    const option = view.brainstorm?.options[0]?.id;
    if (option !== undefined) {
      const body = { option, reason: "A first guess, before any teaching." };
      const guessed = await call("levelBrainstorm", { params, body });
      must(guessed.brainstorm?.guess?.option === option, `${id}: the guess must be recorded`);
      await refused("levelBrainstorm", { params, body }, "brainstorm_locked");
      await refused("levelBrainstorm", { params, body: { option: "zz" } }, "bad_request");
    }

    const hinted = await call("levelHint", { params });
    must(hinted.hints.revealed.length === 1, `${id}: one hint is revealed at a time`);
    must(hinted.hints.remaining === view.hints.remaining - 1, `${id}: one hint fewer remains`);

    await refused("levelIdeal", { params }, "ideal_locked");
    await refused("levelVerify", { params, body: { flags: 3 } }, "bad_request");

    // Check my work, until it is right: the mock goes through the verdicts in order.
    const kinds: string[] = [];
    for (let attempt = 1; attempt <= 3 && kinds.at(-1) !== "right"; attempt += 1) {
      const verdict = await call("levelVerify", { params, body: { flags: {}, quizzes: {} } });
      must(verdict.attempt === attempt, `${id}: attempts are counted from 1`);
      kinds.push(verdict.verdict);
      if (verdict.verdict === "right" && verdict.earned.checklist !== null) checklist += 1;
    }
    must(
      kinds.join() === "wrong,works_but_wrong,right" || kinds.join() === "wrong,right",
      `${id}: verify must cycle wrong, works_but_wrong, right; it gave ${kinds.join()}`,
    );

    const ideal = await call("levelIdeal", { params });
    must(ideal.level === id, `${id}: the ideal answer is this level's`);
    const plan = await call("levelReset", { params });
    must(!plan.done, `${id}: a reset without confirm is only a plan`);
    const done = await call("levelReset", { params, body: { confirm: true } });
    must(done.done && done.remove.length === plan.remove.length, `${id}: confirm does the plan`);

    const after = await call("level", { params });
    must(after.status === "passed" && after.idealUnlocked, `${id} must be passed after a Right`);
    ok(`2  ${id}: view, start, brainstorm, hint, verify (${kinds.join(", ")}), ideal, reset`);
  }

  const end = await call("state");
  must(end.nextLevel === null, "with every level passed there is no next level");
  must(end.checklist.length === checklist, "each earned checklist line is in the state");

  const world = await call("world", { query: { daemon: "dev" } });
  const sizes = [world.containers.length, world.networks.length, world.volumes.length];
  must(sizes.join() === "12,4,6", `the mock starts with the busy yard, not one of ${sizes.join()}`);
  await refused("world", { query: { daemon: "host" } }, "bad_request");
  await refused("world", { query: { daemon: "prod" } }, "yard_unreachable");
  ok("2  /api/world answers a WorldSnapshot of the dev yard: 12 containers, 4 networks, 6 volumes");
}

async function replay(name: EventScriptName, listener: Listener, speed: number): Promise<void> {
  const recorded = EVENT_SCRIPTS[name].steps.map((step) => step.message);
  const from = listener.messages.length;
  const startedAt = Date.now();
  const response = await fetch(`${base}/mock/play?script=${name}&speed=${speed}`, {
    method: "POST",
  });
  const result = mockPlayResultSchema.parse(await response.json());
  must(result.messages === recorded.length, `${name}: the mock must replay every step`);
  await listener.until(from + recorded.length, result.durationMs + 5000);
  const took = Date.now() - startedAt;
  const got = listener.messages.slice(from, from + recorded.length);

  must(
    got.map(eventLine).join("\n") === recorded.map(eventLine).join("\n"),
    `${name}: the events must arrive in the script's order, each as recorded`,
  );
  got.forEach((message, index) => {
    const original = recorded[index];
    if (message.type !== "world" || original?.type !== "world") return;
    must(
      worldLine(message.snapshot) === worldLine(original.snapshot),
      `${name}: world ${index} must be the script's world`,
    );
  });
  const times = got.flatMap((message) => (message.type === "docker" ? [message.event.time] : []));
  must(times.join() === [...times].sort().join(), `${name}: event times must go forward`);
  const first = Date.parse(times[0]?.slice(0, 23) + "Z");
  must(Math.abs(first - startedAt) < 60_000, `${name}: a replay is stamped with the present time`);
  // Spread over the script's length, not sent in one burst.
  must(took >= result.durationMs * 0.9, `${name}: ${took} ms is too fast for ${result.durationMs}`);
  const pace = speed === 1 ? "in real time" : `${speed} times as fast as real time`;
  ok(
    `3  ${name}: ${times.length} events in order and ${got.length - times.length} worlds, each valid, over ${took} ms, ${pace}`,
  );
}

async function socket(): Promise<void> {
  const listener = await listen();
  await listener.until(2, 3000);
  const [hello, world] = listener.messages;
  must(hello?.type === "hello" && hello.daemons.includes("dev"), "the first message is hello");
  must(world?.type === "world", "the second message is the yard's world");
  covered.add("ws");
  ok("3  the WebSocket greets with hello, then the world");

  // The first script is played as it was written, in real time; the longer two are sped up.
  const [first, ...others] = EVENT_SCRIPT_NAMES;
  await replay(first, listener, 1);
  const recordedMs = EVENT_SCRIPTS[first].steps.at(-1)?.atMs ?? 0;
  must(recordedMs >= 3000, "the first script is long enough to tell real time from a burst");
  for (const name of others) await replay(name, listener, fast);
  must(
    !listener.messages.some((message) => message.type === "progress"),
    "a replay changes no progress",
  );

  // A page that lost its connection asks for what it missed.
  const events = listener.messages.flatMap((message) =>
    message.type === "docker" ? [message] : [],
  );
  const middle = events[Math.floor(events.length / 2)];
  must(middle !== undefined, "the replays must have sent events");
  const late = await listen({ since: middle.event.time });
  const missed = events.filter((message) => message.event.time > middle.event.time);
  await late.until(1 + missed.length + 1, 3000);
  const resent = late.messages.slice(1, 1 + missed.length);
  must(
    resent.map(eventLine).join("\n") === missed.map(eventLine).join("\n"),
    "with ?since= the events after that time are sent again, oldest first",
  );
  must(late.messages.at(-1)?.type === "world", "after the missed events comes the world");
  ok(`3  reconnecting with ?since= replays the ${missed.length} events after it, then the world`);

  // Progress is pushed too: a change made over HTTP reaches every open socket.
  const before = listener.messages.length;
  await fetch(`${base}/mock/reset`, { method: "POST" });
  await listener.until(before + 2, 3000);
  const pushed = listener.messages.slice(before).map((message) => message.type);
  must(
    pushed.includes("progress") && pushed.includes("world"),
    "a reset pushes world and progress",
  );

  const down = await fetch(`${base}/mock/yard?reachable=false`, { method: "POST" });
  must(down.status === 200, "/mock/yard must answer");
  const health = await call("health");
  must(!health.yard.reachable && health.yard.version === null, "the yard must read as down");
  await refused("world", { query: { daemon: "dev" } }, "yard_unreachable");
  await fetch(`${base}/mock/yard?reachable=true`, { method: "POST" });
  ok("3  /mock/reset pushes a world and the progress; /mock/yard makes the yard unreachable");

  listener.close();
  late.close();
}

try {
  await routes();
  await socket();
  const all = Object.keys(API_ROUTES) as ApiRouteName[];
  const missing = all.filter((name) => !covered.has(name));
  must(missing.length === 0, `routes of the table that never answered: ${missing.join(", ")}`);
  ok(`2  every route in the table answered with a body its schema accepts (${all.length} routes)`);
} catch (error) {
  console.log(`FAIL  ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
