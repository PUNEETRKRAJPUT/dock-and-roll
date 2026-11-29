import { describe, expect, test } from "vitest";

import {
  API_ERROR_CODES,
  API_ERROR_STATUS,
  API_PATHS,
  API_ROUTES,
  apiError,
  apiErrorSchema,
  apiPath,
  resetRequestSchema,
  verifyRequestSchema,
  worldQuerySchema,
  wsQuerySchema,
  type ApiRouteName,
} from "../../src/index.js";

const names = Object.keys(API_PATHS) as ApiRouteName[];

describe("the route table", () => {
  test("holds every route of the engine spec (P0-07), and nothing else", () => {
    expect(names.map((name) => `${API_PATHS[name].method} ${API_PATHS[name].path}`)).toEqual([
      "GET /health",
      "GET /api/state",
      "POST /api/player",
      "GET /api/levels/:id",
      "POST /api/levels/:id/start",
      "POST /api/levels/:id/brainstorm",
      "POST /api/levels/:id/hint",
      "POST /api/levels/:id/verify",
      "POST /api/levels/:id/reset",
      "GET /api/levels/:id/ideal",
      "GET /api/world",
      "GET /ws",
    ]);
  });

  test("gives each path the same method and path as API_PATHS, and a response schema", () => {
    expect(Object.keys(API_ROUTES)).toEqual(names);
    for (const name of names) {
      expect(API_ROUTES[name]).toMatchObject(API_PATHS[name]);
      expect(API_ROUTES[name].response).toBeDefined();
    }
  });

  test("every POST has a body schema, every path with :id has params, and only /ws is a socket", () => {
    for (const name of names) {
      const route: {
        method: string;
        path: string;
        body?: unknown;
        params?: unknown;
        socket?: boolean;
      } = API_ROUTES[name];
      expect(route.body !== undefined, `${name} body`).toBe(route.method === "POST");
      expect(route.params !== undefined, `${name} params`).toBe(route.path.includes(":id"));
      expect(route.socket === true, `${name} socket`).toBe(name === "ws");
    }
  });
});

describe("apiPath", () => {
  test("fills in the level id and escapes it", () => {
    expect(apiPath("levelStart", { id: "ch1-05-logs-mein-sab-likha-hai" })).toBe(
      "/api/levels/ch1-05-logs-mein-sab-likha-hai/start",
    );
    expect(apiPath("level", { id: "a/b c" })).toBe("/api/levels/a%2Fb%20c");
  });

  test("adds a query string, leaving out what is undefined", () => {
    expect(apiPath("health", {})).toBe("/health");
    expect(apiPath("world", {}, { daemon: "dev" })).toBe("/api/world?daemon=dev");
    expect(apiPath("ws", {}, { since: "2026-11-29T04:12:07.461876391Z", other: undefined })).toBe(
      "/ws?since=2026-11-29T04%3A12%3A07.461876391Z",
    );
  });
});

describe("requests", () => {
  test("a POST with nothing to say sends an empty object, and nothing else is accepted", () => {
    const { body } = API_ROUTES.levelHint;
    expect(body.safeParse({}).success).toBe(true);
    expect(body.safeParse({ hint: 2 }).success).toBe(false);
    expect(body.safeParse(undefined).success).toBe(false);
  });

  test("a check with no answers is a valid request", () => {
    expect(verifyRequestSchema.parse({})).toEqual({ flags: {}, quizzes: {} });
    const answers = {
      flags: { last_booking: "SP-48213" },
      quizzes: { hub_limit_fix: { selected: ["a"], reason: "Pulls are counted per address." } },
    };
    expect(verifyRequestSchema.parse(answers)).toEqual(answers);
    expect(verifyRequestSchema.safeParse({ flags: { "Last Booking": "x" } }).success).toBe(false);
  });

  test("a reset is only a plan unless it says confirm", () => {
    expect(resetRequestSchema.parse({})).toEqual({ confirm: false });
    expect(resetRequestSchema.parse({ confirm: true })).toEqual({ confirm: true });
  });

  test("the world is the dev yard unless another is named, and only a known yard is accepted", () => {
    expect(worldQuerySchema.parse({})).toEqual({ daemon: "dev" });
    expect(worldQuerySchema.parse({ daemon: "node-2" })).toEqual({ daemon: "node-2" });
    expect(worldQuerySchema.safeParse({ daemon: "host" }).success).toBe(false);
  });

  test("since is a time as an event carries it", () => {
    expect(wsQuerySchema.safeParse({}).success).toBe(true);
    expect(wsQuerySchema.safeParse({ since: "2026-11-29T04:12:07.461876391Z" }).success).toBe(true);
    expect(wsQuerySchema.safeParse({ since: "1764389527" }).success).toBe(false);
    expect(wsQuerySchema.safeParse({ since: "2026-11-29T04:12:07Z" }).success).toBe(false);
  });
});

describe("errors", () => {
  test("every code has an HTTP status that is an error", () => {
    expect(API_ERROR_CODES.length).toBeGreaterThan(8);
    for (const code of API_ERROR_CODES) {
      expect(API_ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
      expect(apiErrorSchema.safeParse(apiError(code, "A sentence.")).success).toBe(true);
    }
  });

  test("the codes the spec names are there", () => {
    for (const code of ["yard_unreachable", "level_locked", "refused_by_guard", "not_found"]) {
      expect(API_ERROR_CODES).toContain(code);
    }
  });

  test("an unknown code, an empty message and an extra key are all rejected", () => {
    expect(apiErrorSchema.safeParse({ error: { code: "oops", message: "x" } }).success).toBe(false);
    expect(apiErrorSchema.safeParse(apiError("internal", " ")).success).toBe(false);
    const extra = { error: { code: "internal", message: "x", stack: "at ..." } };
    expect(apiErrorSchema.safeParse(extra).success).toBe(false);
  });
});
