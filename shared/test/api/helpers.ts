import type { z } from "zod";

import {
  API_ERROR_FIXTURES,
  apiErrorSchema,
  EVENT_SCRIPTS,
  eventScriptSchema,
  GAME_STATE_FRESH,
  GAME_STATE_NEW,
  GAME_STATE_PLAYING,
  gameStateSchema,
  HEALTH_OK,
  HEALTH_YARD_DOWN,
  healthSchema,
  IDEAL_FIXTURE,
  idealSchema,
  LEVEL_VIEW_FIXTURES,
  LEVEL_VIEW_IN_PROGRESS,
  levelViewSchema,
  RESET_DONE,
  RESET_PLAN,
  resetPlanSchema,
  START_RESULT_FILE,
  START_RESULT_TERMINAL,
  startResultSchema,
  VERDICT_RIGHT,
  VERDICT_WORKS_BUT_WRONG,
  VERDICT_WRONG,
  verdictSchema,
  WORLD_BUSY,
  worldSnapshotSchema,
  type WorldSnapshot,
} from "../../src/index.js";

export interface Example {
  /** What the fixture is called, for the test's name. */
  readonly name: string;
  readonly schema: z.ZodType;
  readonly value: unknown;
}

/** Every recorded example, beside the schema that must accept it. */
export const EXAMPLES: readonly Example[] = [
  { name: "HEALTH_OK", schema: healthSchema, value: HEALTH_OK },
  { name: "HEALTH_YARD_DOWN", schema: healthSchema, value: HEALTH_YARD_DOWN },
  { name: "GAME_STATE_NEW", schema: gameStateSchema, value: GAME_STATE_NEW },
  { name: "GAME_STATE_FRESH", schema: gameStateSchema, value: GAME_STATE_FRESH },
  { name: "GAME_STATE_PLAYING", schema: gameStateSchema, value: GAME_STATE_PLAYING },
  ...LEVEL_VIEW_FIXTURES.map((value) => ({
    name: `LEVEL_VIEW_FIXTURES ${value.id}`,
    schema: levelViewSchema,
    value,
  })),
  { name: "LEVEL_VIEW_IN_PROGRESS", schema: levelViewSchema, value: LEVEL_VIEW_IN_PROGRESS },
  { name: "START_RESULT_TERMINAL", schema: startResultSchema, value: START_RESULT_TERMINAL },
  { name: "START_RESULT_FILE", schema: startResultSchema, value: START_RESULT_FILE },
  { name: "VERDICT_WRONG", schema: verdictSchema, value: VERDICT_WRONG },
  { name: "VERDICT_WORKS_BUT_WRONG", schema: verdictSchema, value: VERDICT_WORKS_BUT_WRONG },
  { name: "VERDICT_RIGHT", schema: verdictSchema, value: VERDICT_RIGHT },
  { name: "IDEAL_FIXTURE", schema: idealSchema, value: IDEAL_FIXTURE },
  { name: "RESET_PLAN", schema: resetPlanSchema, value: RESET_PLAN },
  { name: "RESET_DONE", schema: resetPlanSchema, value: RESET_DONE },
  { name: "WORLD_BUSY", schema: worldSnapshotSchema, value: WORLD_BUSY },
  ...Object.values(EVENT_SCRIPTS).map((value) => ({
    name: `EVENT_SCRIPTS ${value.name}`,
    schema: eventScriptSchema,
    value,
  })),
  ...API_ERROR_FIXTURES.map((value) => ({
    name: `API_ERROR_FIXTURES ${value.error.code}`,
    schema: apiErrorSchema,
    value,
  })),
];

/** Every world snapshot in the fixtures: the busy yard and each state of each script. */
export function everyWorld(): { readonly name: string; readonly world: WorldSnapshot }[] {
  const worlds = [{ name: "WORLD_BUSY", world: WORLD_BUSY }];
  for (const script of Object.values(EVENT_SCRIPTS)) {
    script.steps.forEach((step, index) => {
      if (step.message.type === "world") {
        worlds.push({ name: `${script.name} step ${index}`, world: step.message.snapshot });
      }
    });
  }
  return worlds;
}

/** Docker's own maps: any key is allowed in them, so the unknown-key test leaves them alone. */
const FREE_MAPS: ReadonlySet<string> = new Set(["labels", "attrs"]);

/**
 * Every plain object inside a value, with the path to it, except Docker's free maps. The path
 * is a list of keys and indexes from the top.
 */
export function objectPaths(value: unknown, path: (string | number)[] = []): (string | number)[][] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => objectPaths(item, [...path, index]));
  }
  if (value === null || typeof value !== "object") return [];
  const inner = Object.entries(value).flatMap(([key, item]) =>
    FREE_MAPS.has(key) ? [] : objectPaths(item, [...path, key]),
  );
  return [path, ...inner];
}

/** A deep copy of `value` with one more key on the object at `path`. */
export function withExtraKey(value: unknown, path: readonly (string | number)[]): unknown {
  const copy: unknown = structuredClone(value);
  let node = copy as Record<string | number, unknown>;
  for (const key of path) node = node[key] as Record<string | number, unknown>;
  node["not_in_the_contract"] = "x";
  return copy;
}

/** Every string anywhere inside a value. */
export function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(stringsIn);
  return [];
}

/** Every key anywhere inside a value. */
export function keysIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysIn);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => [key, ...keysIn(item)]);
  }
  return [];
}
