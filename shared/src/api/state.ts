/**
 * `GET /api/state`: everything the route map, the log and the portfolio are drawn from.
 */
import { z } from "zod";

import { DAEMONS, IMPACT_METRICS, MODES } from "../level/schema.js";
import {
  chapterIdSchema,
  count,
  levelIdSchema,
  levelStatusSchema,
  text,
  timeSchema,
  verdictKindSchema,
} from "./common.js";

/**
 * A name is 2 to 24 characters: Roman letters, spaces, dots, hyphens and apostrophes (design
 * brief, section 5.1). It starts with a letter and does not end in a space.
 */
export const playerNameSchema = z
  .string()
  .regex(
    /^(?=.{2,24}$)[A-Za-z][A-Za-z .'-]*[A-Za-z.]$/,
    "must be 2 to 24 Roman letters; spaces, dots, hyphens and apostrophes are fine",
  );

export const playerSchema = z.strictObject({
  /** Made by the engine when the save file is created. `{{player.id}}` in level text. */
  id: text,
  /** Null until the learner has typed it: the page then shows the welcome screens. */
  name: playerNameSchema.nullable(),
});

/** One line of the production checklist, earned by passing a level. */
export const checklistLineSchema = z.strictObject({
  level: levelIdSchema,
  /** The sentence, in the learner's voice ("I ..."). Never sent before it is earned. */
  line: text,
  earnedAt: timeSchema,
});

/** One row of the impact log: something measured before and after, on the learner's machine. */
export const impactRowSchema = z.strictObject({
  level: levelIdSchema,
  metric: z.enum(IMPACT_METRICS),
  /** What was measured, in words: "search-api repeat build after a one-line change". */
  label: text,
  /** In the metric's own unit (`image_mb`: MB, `build_seconds`: seconds). Null: not measured. */
  before: z.number().min(0).nullable(),
  after: z.number().min(0).nullable(),
  measuredAt: timeSchema,
});

export const levelSummarySchema = z.strictObject({
  id: levelIdSchema,
  title: text,
  mode: z.enum(MODES),
  /** Which yard the level plays in, as the level file says it: dev, prod or cluster. */
  daemon: z.enum(DAEMONS),
  status: levelStatusSchema,
  /** How many times Check my work has been pressed. */
  attempts: count,
  hintsUsed: count,
  /** The last verdict, for the signal on the route map; null before the first check. */
  lastVerdict: verdictKindSchema.nullable(),
});

export const chapterSummarySchema = z.strictObject({
  id: chapterIdSchema,
  title: text,
  station: text,
  /** One or two story lines, in Hinglish, from the chapter file. */
  premise: text,
  /** In play order. */
  levels: z.array(levelSummarySchema).min(1),
});

export const gameStateSchema = z.strictObject({
  player: playerSchema,
  /** In route order. Only the chapters that have levels on disk. */
  chapters: z.array(chapterSummarySchema),
  /** The level Continue opens: the first one that is open or started. Null when all are passed. */
  nextLevel: levelIdSchema.nullable(),
  /** The lines earned so far, oldest first. */
  checklist: z.array(checklistLineSchema),
  /** How many lines the whole game has, so the sheet can show what is left without wording. */
  checklistTotal: count,
  /** Oldest first. */
  impact: z.array(impactRowSchema),
});

export type Player = z.output<typeof playerSchema>;
export type ChecklistLine = z.output<typeof checklistLineSchema>;
export type ImpactRow = z.output<typeof impactRowSchema>;
export type LevelSummary = z.output<typeof levelSummarySchema>;
export type ChapterSummary = z.output<typeof chapterSummarySchema>;
export type GameState = z.output<typeof gameStateSchema>;
