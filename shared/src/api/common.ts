/**
 * The small zod pieces the API schemas are built from.
 *
 * Every object in the contract is strict: an unknown key is an error, on both sides. The engine
 * cannot grow a field the page does not know about, and a test that feeds the page a made-up
 * shape fails instead of passing by accident.
 */
import { z } from "zod";

import { parseLevelId } from "../level/names.js";
import { CHAPTER_IDS } from "../level/route.js";
import { LEVEL_STATUSES, VERDICT_KINDS, YARD_IDS } from "./constants.js";

export const yardIdSchema = z.enum(YARD_IDS);

/**
 * A moment in UTC, RFC 3339, as Docker writes its own times: `2026-11-29T04:12:07.461876391Z`,
 * with up to nine digits of a second (the API reference's own examples have eight and nine).
 */
export const timeSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/,
    'must be a UTC time such as "2026-11-29T04:12:07.461876391Z"',
  );

/**
 * The time of an event: the same, always with all nine digits. Two such times compare as text
 * the way they compare as times, which is how the page says "everything after this" when it
 * reconnects, without either side parsing a nanosecond.
 */
export const eventTimeSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{9}Z$/,
    'must be a UTC time with nine digits of a second, such as "2026-11-29T04:12:07.461876391Z"',
  );

export const levelIdSchema = z
  .string()
  .refine(
    (value) => parseLevelId(value) !== null,
    "must be a level id, like ch1-05-logs-mein-sab-likha-hai",
  );

export const chapterIdSchema = z.enum(CHAPTER_IDS);

export const levelStatusSchema = z.enum(LEVEL_STATUSES);
export const verdictKindSchema = z.enum(VERDICT_KINDS);

/** Text a person will read: never empty. */
export const text = z.string().refine((value) => value.trim() !== "", "must not be empty");

/** 0, 1, 2, ... */
export const count = z.number().int().min(0);

/** `a`, `b`, `shell_form`: an id a level file gives to an option, a flag, a quiz, an antipattern. */
export const shortIdSchema = z.string().regex(/^[a-z][a-z0-9_]*$/);

/** Labels and event attributes: Docker's own keys and values, passed on untouched. */
export const stringMap = z.record(z.string(), z.string());
