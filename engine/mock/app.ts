/**
 * The mock engine: every route of the contract's table, served without Docker.
 *
 * Each route is registered from `API_ROUTES`, its input is checked against the route's schemas
 * and its answer is checked against the route's response schema before it is sent, so the mock
 * cannot drift from the contract: a wrong shape is a 500 here, not a surprise in the page.
 *
 * Three routes exist only here, under `/mock`, for whoever is building the page:
 *   POST /mock/play?script=<name>&speed=<n>   replay an event script over the WebSocket
 *   POST /mock/yard?reachable=false           pretend the yard went down (or came back)
 *   POST /mock/reset                          forget the game and go back to the busy yard
 */
import type { IncomingMessage } from "node:http";

import {
  API_ERROR_STATUS,
  API_ROUTES,
  apiError,
  type ApiErrorCode,
  type ApiRoute,
  type ApiRouteName,
  buildEventScript,
  type DockerMessage,
  EVENT_SCRIPT_NAMES,
  type EventScriptName,
  type LevelSet,
  type ServerMessage,
  serverMessageSchema,
  WORLD_BUSY,
  type WorldSnapshot,
} from "@dnr/shared";
import { fastify, type FastifyInstance, type FastifyReply } from "fastify";
import { type WebSocket, WebSocketServer } from "ws";
import { z } from "zod";

import { ApiFailure, createGame } from "./game.js";

export const MOCK_VERSION = "0.0.0-mock";
/** The Docker Engine version the mock's yard claims: the newest in docs/docker-docs-digest.md. */
const YARD_VERSION = "29.10.1";
/** How many events are kept for a page that reconnects with `?since=`. */
const KEPT_EVENTS = 200;

export const mockPlayQuerySchema = z.strictObject({
  script: z.enum(EVENT_SCRIPT_NAMES),
  /** 1 is real time, 10 is ten times as fast. */
  speed: z.coerce.number().min(0.1).max(100).default(1),
});

export const mockPlayResultSchema = z.strictObject({
  script: z.enum(EVENT_SCRIPT_NAMES),
  /** How many messages will be sent, and how many of them are events. */
  messages: z.number().int(),
  events: z.number().int(),
  /** How long the replay takes at the speed asked for. */
  durationMs: z.number().int(),
});

export const mockYardQuerySchema = z.strictObject({
  reachable: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export type MockPlayResult = z.output<typeof mockPlayResultSchema>;

type HttpRouteName = Exclude<ApiRouteName, "ws">;

interface RouteInput {
  readonly params: unknown;
  readonly query: unknown;
  readonly body: unknown;
}

export interface MockEngine {
  readonly app: FastifyInstance;
  /** Stops any replay, closes every socket and the server. */
  close(): Promise<void>;
}

/** An ISO time with nine digits of a second, as the contract's times are written. */
const now = () => new Date().toISOString().replace("Z", "000000Z");

function firstProblem(error: z.ZodError): string {
  const [issue] = error.issues;
  if (issue === undefined) return "does not fit";
  const where = issue.path.join(".");
  return where === "" ? issue.message : `${where}: ${issue.message}`;
}

export function createMockEngine(set: LevelSet): MockEngine {
  const app = fastify({ logger: false });
  const sockets = new WebSocketServer({ noServer: true });
  const game = createGame(set, now);

  let yardReachable = true;
  let world: WorldSnapshot = WORLD_BUSY;
  let recent: DockerMessage[] = [];
  let timers: NodeJS.Timeout[] = [];

  // ---- sending ----------------------------------------------------------------------------

  function refuse(reply: FastifyReply, code: ApiErrorCode, message: string) {
    return reply.code(API_ERROR_STATUS[code]).send(apiError(code, message));
  }

  function send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }

  function broadcast(message: ServerMessage): void {
    // Checked like an HTTP answer: the mock never sends a message the contract does not know.
    const checked = serverMessageSchema.parse(message);
    if (checked.type === "docker") {
      recent = [...recent, checked].slice(-KEPT_EVENTS);
      game.sawYardEvent();
    }
    if (checked.type === "world") world = checked.snapshot;
    for (const socket of sockets.clients) send(socket, checked);
  }

  const progressChanged = () => broadcast({ type: "progress", state: game.state() });

  function needYard(): void {
    if (!yardReachable) {
      throw new ApiFailure(
        "yard_unreachable",
        "The yard did not answer. Nothing was marked wrong.",
      );
    }
  }

  function stopReplay(): void {
    for (const timer of timers) clearTimeout(timer);
    timers = [];
  }

  // ---- the contract's routes --------------------------------------------------------------

  const level = (input: RouteInput) => (input.params as { id: string }).id;

  const handlers: Readonly<Record<HttpRouteName, (input: RouteInput) => unknown>> = {
    health: () => ({
      ok: true,
      version: MOCK_VERSION,
      levels: game.levelCount,
      yard: { reachable: yardReachable, version: yardReachable ? YARD_VERSION : null },
    }),
    state: () => game.state(),
    player: (input) => {
      const state = game.setName((input.body as { name: string }).name);
      progressChanged();
      return state;
    },
    level: (input) => game.view(level(input)),
    levelStart: (input) => {
      needYard();
      const id = level(input);
      const result = game.start(id);
      // The real engine reports a pull as it goes; the mock says "half" and "done" at once.
      for (const image of result.images.pulled) {
        broadcast({ type: "pull", daemon: "dev", image, percent: 50 });
        broadcast({ type: "pull", daemon: "dev", image, percent: 100 });
      }
      progressChanged();
      return result;
    },
    levelBrainstorm: (input) => {
      const body = input.body as { option: string; reason?: string };
      return game.brainstorm(level(input), body.option, body.reason);
    },
    levelHint: (input) => {
      const view = game.hint(level(input));
      progressChanged();
      return view;
    },
    levelVerify: (input) => {
      needYard();
      const verdict = game.verify(level(input));
      progressChanged();
      return verdict;
    },
    levelReset: (input) => {
      const { confirm } = input.body as { confirm: boolean };
      if (confirm) needYard();
      return game.reset(level(input), confirm);
    },
    levelIdeal: (input) => game.ideal(level(input)),
    world: (input) => {
      needYard();
      const { daemon } = input.query as { daemon: string };
      if (daemon !== "dev") {
        throw new ApiFailure(
          "yard_unreachable",
          `The mock engine has only the dev yard, not ${daemon}.`,
        );
      }
      return { ...world, takenAt: now() };
    },
  };

  /** Checks one part of a request. A part the route has no schema for is not read at all. */
  function parsePart(schema: z.ZodType | undefined, value: unknown, part: string): unknown {
    if (schema === undefined) return undefined;
    const result = schema.safeParse(value);
    if (!result.success) {
      throw new ApiFailure(
        "bad_request",
        `The ${part} does not fit: ${firstProblem(result.error)}.`,
      );
    }
    return result.data;
  }

  for (const name of Object.keys(handlers) as HttpRouteName[]) {
    const route: ApiRoute = API_ROUTES[name];
    app.route({
      method: route.method,
      url: route.path,
      handler: (request, reply) => {
        const input: RouteInput = {
          params: parsePart(route.params, request.params, "path"),
          query: parsePart(route.query, request.query, "query"),
          // A POST sent with no body at all is read as the empty object it should have sent.
          body: parsePart(route.body, request.body ?? {}, "body"),
        };
        const answer = route.response.safeParse(handlers[name](input));
        if (!answer.success) {
          const problem = firstProblem(answer.error);
          return refuse(
            reply,
            "internal",
            `The mock engine made a wrong ${name} answer: ${problem}.`,
          );
        }
        return reply.send(answer.data);
      },
    });
  }

  // ---- the mock's own routes --------------------------------------------------------------

  app.post("/mock/play", (request, reply) => {
    const query = mockPlayQuerySchema.safeParse(request.query);
    if (!query.success) {
      const names = EVENT_SCRIPT_NAMES.join(", ");
      return refuse(reply, "bad_request", `Say which script: ?script= one of ${names}.`);
    }
    const { speed } = query.data;
    const name: EventScriptName = query.data.script;
    const script = buildEventScript(name, Date.now(), speed);
    stopReplay();
    for (const step of script.steps) {
      timers.push(setTimeout(() => broadcast(step.message), step.atMs));
    }
    const result: MockPlayResult = {
      script: name,
      messages: script.steps.length,
      events: script.steps.filter((step) => step.message.type === "docker").length,
      durationMs: script.steps.at(-1)?.atMs ?? 0,
    };
    return reply.send(mockPlayResultSchema.parse(result));
  });

  app.post("/mock/yard", (request, reply) => {
    const query = mockYardQuerySchema.safeParse(request.query);
    if (!query.success) {
      return refuse(reply, "bad_request", "Say which: ?reachable=true or ?reachable=false.");
    }
    yardReachable = query.data.reachable;
    return reply.send(handlers.health({ params: undefined, query: undefined, body: undefined }));
  });

  app.post("/mock/reset", (_request, reply) => {
    stopReplay();
    game.forgetEverything();
    yardReachable = true;
    recent = [];
    broadcast({ type: "world", snapshot: { ...WORLD_BUSY, takenAt: now() } });
    progressChanged();
    return reply.send(game.state());
  });

  // ---- errors -----------------------------------------------------------------------------

  app.setNotFoundHandler((request, reply) =>
    refuse(reply, "not_found", `The mock engine has no route ${request.method} ${request.url}.`),
  );

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ApiFailure) return refuse(reply, error.code, error.message);
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    const message = error instanceof Error ? error.message : String(error);
    // Fastify's own 4xx errors are about the request: a body that is not JSON, for example.
    return status >= 400 && status < 500
      ? refuse(reply, "bad_request", message)
      : refuse(reply, "internal", message);
  });

  // ---- the WebSocket ----------------------------------------------------------------------

  function greet(socket: WebSocket, request: IncomingMessage): void {
    const url = new URL(request.url ?? "/", "http://mock");
    const query = API_ROUTES.ws.query.safeParse(Object.fromEntries(url.searchParams));
    send(socket, { type: "hello", version: MOCK_VERSION, time: now(), daemons: ["dev"] });
    const since = query.success ? query.data.since : undefined;
    if (since !== undefined) {
      for (const message of recent) if (message.event.time > since) send(socket, message);
    }
    if (yardReachable) send(socket, { type: "world", snapshot: { ...world, takenAt: now() } });
    // The page sends nothing. Whatever arrives is dropped, and a broken socket is just gone.
    socket.on("error", () => socket.terminate());
  }

  app.server.on("upgrade", (request, tcp, head) => {
    const { pathname } = new URL(request.url ?? "/", "http://mock");
    if (pathname !== API_ROUTES.ws.path) {
      tcp.destroy();
      return;
    }
    sockets.handleUpgrade(request, tcp, head, (socket) => greet(socket, request));
  });

  return {
    app,
    async close() {
      stopReplay();
      for (const socket of sockets.clients) socket.close(1001, "the mock engine is stopping");
      // A page that does not answer the closing handshake is cut off, so stopping never hangs.
      const cutOff = setTimeout(() => {
        for (const socket of sockets.clients) socket.terminate();
      }, 500);
      await new Promise<void>((done) => sockets.close(() => done()));
      clearTimeout(cutOff);
      await app.close();
    },
  };
}
