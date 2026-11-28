/**
 * The small zod pieces every part of the level format is built from. Each one turns a rule from
 * names.ts into a field, with the sentence a level writer will read when the rule is broken.
 */
import { z } from "zod";

import {
  composeProjectProblem,
  createdNameProblem,
  dataPathProblem,
  imageRefProblem,
  knownNameProblem,
  learnerPortProblem,
  memoryProblem,
  pathProblem,
  pinnedImageProblem,
  targetProblem,
  type TargetKind,
  type TopFolder,
} from "./names.js";

/** A string field checked by one of the "...Problem" functions. */
function checked(problem: (value: string) => string | null) {
  return z.string().superRefine((value, ctx) => {
    const message = problem(value);
    if (message !== null) ctx.addIssue({ code: "custom", message });
  });
}

/** Text a person will read: anything but empty. Templates are allowed. */
export const sentence = z.string().refine((value) => value.trim() !== "", "must not be empty");

/** A short heading, at most 60 characters, with no template in it (its length must not move). */
export const title = sentence
  .refine((value) => value.length <= 60, "is longer than 60 characters")
  .refine((value) => !value.includes("{{"), "cannot hold a template");

/** A value a check compares with: what JSON can hold at a leaf. */
export const scalar = z.union([z.string(), z.number(), z.boolean(), z.null()], {
  error: "must be a string, a number, true, false or null",
});
export type Scalar = z.output<typeof scalar>;

/**
 * What `contains` looks for. A plain value: the text holds it, or the list has it as an item.
 * A mapping: the list has an item with all of these fields, which is how a check finds "the
 * mount named sp-data at /data" in a list of mounts without knowing its position.
 */
export const needle = z.union(
  [z.string(), z.number(), z.boolean(), z.null(), z.record(z.string(), scalar)],
  { error: "must be a value, or a mapping of the fields an item of the list must have" },
);

/** A regular expression, written as text, that the engine compiles with `new RegExp`. */
export const regexText = z.string().superRefine((value, ctx) => {
  try {
    new RegExp(value);
  } catch {
    ctx.addIssue({ code: "custom", message: `"${value}" is not a regular expression` });
  }
});

/** `a`, `b`, `shell_form`: the id of an option, an antipattern, a flag, a planted value. */
export const shortId = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, "must be lower-case letters, digits and _, starting with a letter");

export const createdName = checked(createdNameProblem);
export const knownName = checked(knownNameProblem);
export const composeProject = checked(composeProjectProblem);
export const pinnedImage = checked(pinnedImageProblem);
export const anyImage = checked(imageRefProblem);
export const memorySize = checked(memoryProblem);
export const dataPath = checked(dataPathProblem);

export function pathUnder(top: TopFolder) {
  return checked((value) => pathProblem(value, top));
}

/** `container/sp-web`: one of the given kinds, a slash, and a name the game knows. */
export function target(kinds: readonly TargetKind[]) {
  return checked((value) => targetProblem(value, kinds));
}

export const learnerPort = z
  .number()
  .int("must be a whole number")
  .superRefine((value, ctx) => {
    const message = learnerPortProblem(value);
    if (message !== null) ctx.addIssue({ code: "custom", message });
  });

/** A whole number between two bounds, both included. */
export function wholeNumber(min: number, max: number) {
  return z.number().int("must be a whole number").min(min).max(max);
}

/**
 * For a check written as a bag of optional operators: exactly one of them must be present.
 * `allowed` narrows the bag when the kind of check decides which operators make sense.
 */
export function oneOperator(
  value: Readonly<Record<string, unknown>>,
  operators: readonly string[],
  allowed: readonly string[] = operators,
  kind = "this",
): string | null {
  const present = operators.filter((key) => value[key] !== undefined);
  const misplaced = present.filter((key) => !allowed.includes(key));
  if (misplaced.length > 0) {
    return `"${misplaced[0]}" does not fit ${kind} check; use one of: ${allowed.join(", ")}`;
  }
  if (present.length === 0) return `needs one of: ${allowed.join(", ")}`;
  if (present.length > 1) {
    return `has ${present.join(" and ")}; a check tests one thing, so write one check for each`;
  }
  return null;
}
