/**
 * The route table: every path of `API_PATHS` with the schema of what goes in and what comes
 * back. The engine validates against it before it answers, the mock engine serves from it, and
 * the checks of both walk it, so a route cannot exist in one place and not in the other.
 *
 * Any route may answer an `ApiError` instead, with the status `API_ERROR_STATUS` gives its code.
 */
import type { z } from "zod";

import { healthSchema } from "./health.js";
import { idealSchema } from "./ideal.js";
import { levelViewSchema } from "./level-view.js";
import { serverMessageSchema } from "./messages.js";
import { API_PATHS, type ApiMethod, type ApiRouteName } from "./paths.js";
import {
  brainstormRequestSchema,
  emptyRequestSchema,
  levelParamsSchema,
  playerRequestSchema,
  resetRequestSchema,
  verifyRequestSchema,
  worldQuerySchema,
  wsQuerySchema,
} from "./requests.js";
import { resetPlanSchema } from "./reset.js";
import { startResultSchema } from "./start.js";
import { gameStateSchema } from "./state.js";
import { verdictSchema } from "./verdict.js";
import { worldSnapshotSchema } from "./world.js";

export interface ApiRoute {
  readonly method: ApiMethod;
  readonly path: string;
  /** The `:name` parts of the path. */
  readonly params?: z.ZodType;
  /** The query string, every value still text. */
  readonly query?: z.ZodType;
  /** The JSON body of a POST. */
  readonly body?: z.ZodType;
  /** The JSON body of a 200 answer; for the WebSocket, every message the server sends. */
  readonly response: z.ZodType;
  /** True for the one route that upgrades to a WebSocket. */
  readonly socket?: true;
}

const level = { params: levelParamsSchema } as const;

export const API_ROUTES = {
  health: { ...API_PATHS.health, response: healthSchema },
  state: { ...API_PATHS.state, response: gameStateSchema },
  /** Answers the new state. `name_already_set` if the name was set before. */
  player: { ...API_PATHS.player, body: playerRequestSchema, response: gameStateSchema },
  /** `not_found`, or `level_locked` for a level that is not open yet. */
  level: { ...API_PATHS.level, ...level, response: levelViewSchema },
  /** `setup_failed` and `yard_unreachable` are the errors to expect. */
  levelStart: {
    ...API_PATHS.levelStart,
    ...level,
    body: emptyRequestSchema,
    response: startResultSchema,
  },
  /** Answers the level again, now with the guess in it. */
  levelBrainstorm: {
    ...API_PATHS.levelBrainstorm,
    ...level,
    body: brainstormRequestSchema,
    response: levelViewSchema,
  },
  /** Answers the level again, with one more hint revealed. */
  levelHint: {
    ...API_PATHS.levelHint,
    ...level,
    body: emptyRequestSchema,
    response: levelViewSchema,
  },
  levelVerify: {
    ...API_PATHS.levelVerify,
    ...level,
    body: verifyRequestSchema,
    response: verdictSchema,
  },
  levelReset: {
    ...API_PATHS.levelReset,
    ...level,
    body: resetRequestSchema,
    response: resetPlanSchema,
  },
  levelIdeal: { ...API_PATHS.levelIdeal, ...level, response: idealSchema },
  world: { ...API_PATHS.world, query: worldQuerySchema, response: worldSnapshotSchema },
  ws: { ...API_PATHS.ws, query: wsQuerySchema, response: serverMessageSchema, socket: true },
} as const satisfies Record<ApiRouteName, ApiRoute>;

type Routes = typeof API_ROUTES;

/** What a route answers: `ApiResponse<"levelVerify">` is `Verdict`. */
export type ApiResponse<Name extends ApiRouteName> = z.output<Routes[Name]["response"]>;

/** What a POST route takes as its body, as the page writes it; `never` for a route with none. */
export type ApiBody<Name extends ApiRouteName> = Routes[Name] extends {
  readonly body: infer Body extends z.ZodType;
}
  ? z.input<Body>
  : never;

/** What a route takes in its query string; `never` for a route with none. */
export type ApiQuery<Name extends ApiRouteName> = Routes[Name] extends {
  readonly query: infer Query extends z.ZodType;
}
  ? z.input<Query>
  : never;
