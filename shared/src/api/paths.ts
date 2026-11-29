/**
 * Every path the engine serves, with its method, in one place. The engine registers its routes
 * from this table and the page builds its requests from it, so a path is typed once.
 *
 * This file imports nothing: the page can use it without the schemas. The same table with the
 * request and response schemas beside each path is `API_ROUTES` in routes.ts.
 */

export const API_PATHS = {
  /** The engine is up, and whether it can reach the yard. Also the container's health check. */
  health: { method: "GET", path: "/health" },
  /** The player, the route map with every level's status, the checklist and the impact log. */
  state: { method: "GET", path: "/api/state" },
  /** Set the player's name. */
  player: { method: "POST", path: "/api/player" },
  /** One level as the browser may see it. */
  level: { method: "GET", path: "/api/levels/:id" },
  /** Pull the level's images and run its setup. */
  levelStart: { method: "POST", path: "/api/levels/:id/start" },
  /** Record the guess made before any teaching. */
  levelBrainstorm: { method: "POST", path: "/api/levels/:id/brainstorm" },
  /** Reveal the next hint. */
  levelHint: { method: "POST", path: "/api/levels/:id/hint" },
  /** Check my work. */
  levelVerify: { method: "POST", path: "/api/levels/:id/verify" },
  /** List what a reset would remove, or with `confirm` remove exactly that. */
  levelReset: { method: "POST", path: "/api/levels/:id/reset" },
  /** The reference answer, once it is unlocked. */
  levelIdeal: { method: "GET", path: "/api/levels/:id/ideal" },
  /** A snapshot of one yard. */
  world: { method: "GET", path: "/api/world" },
  /** The WebSocket: a GET that upgrades. The server sends `ServerMessage`s; it reads nothing. */
  ws: { method: "GET", path: "/ws" },
} as const;

export type ApiRouteName = keyof typeof API_PATHS;
export type ApiMethod = (typeof API_PATHS)[ApiRouteName]["method"];

/** The names of the `:params` in a path, as a union: `"id"` for `/api/levels/:id/start`. */
type ParamNames<Path extends string> = Path extends `${string}:${infer Name}/${infer Rest}`
  ? Name | ParamNames<`/${Rest}`>
  : Path extends `${string}:${infer Name}`
    ? Name
    : never;

export type ApiPathParams<Name extends ApiRouteName> = {
  readonly [Key in ParamNames<(typeof API_PATHS)[Name]["path"]>]: string;
};

type QueryValue = string | number | boolean | undefined;

/**
 * The path of a route with its parameters filled in and an optional query string:
 * `apiPath("levelStart", { id: "ch1-05-logs" })` gives `/api/levels/ch1-05-logs/start`,
 * `apiPath("world", {}, { daemon: "dev" })` gives `/api/world?daemon=dev`.
 */
export function apiPath<Name extends ApiRouteName>(
  name: Name,
  params: ApiPathParams<Name>,
  query: Readonly<Record<string, QueryValue>> = {},
): string {
  const values: Readonly<Record<string, string>> = params;
  const path = API_PATHS[name].path.replace(/:([A-Za-z]+)/g, (_whole, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`apiPath("${name}"): no value for :${key}`);
    return encodeURIComponent(value);
  });
  const pairs = Object.entries(query).flatMap(([key, value]) =>
    value === undefined ? [] : [`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`],
  );
  return pairs.length > 0 ? `${path}?${pairs.join("&")}` : path;
}
