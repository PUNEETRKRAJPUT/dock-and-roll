/**
 * What the validator reports. An issue is a file, a line and a sentence, printed the way
 * compilers print them (`path/to/file.yaml:LINE: message`) so an editor can jump to it.
 *
 * A finding is an issue before its line is known: it names a place in the data by path, and the
 * loader turns the path into a line with the YAML parser's positions.
 */
import type { z } from "zod";

import type { LineHint, PathStep } from "./yaml.js";

export interface LevelIssue {
  readonly file: string;
  readonly line: number;
  readonly message: string;
}

export function formatIssue(issue: LevelIssue): string {
  return `${issue.file}:${issue.line}: ${issue.message}`;
}

export interface Finding {
  /** Where in the data: `["setup", 2, "run", "name"]`. */
  readonly path: readonly PathStep[];
  readonly message: string;
  readonly hint?: LineHint;
  /** Leave the path out of the printed message (it is about the file as a whole). */
  readonly bare?: boolean;
}

/** `setup[2].run.name`, as a level writer would say it. */
export function showPath(path: readonly PathStep[]): string {
  let text = "";
  for (const step of path) {
    if (typeof step === "number") text += `[${step}]`;
    else if (/^[A-Za-z_][\w-]*$/.test(step)) text += text === "" ? step : `.${step}`;
    else text += `["${step}"]`;
  }
  return text;
}

export function findingMessage(finding: Finding): string {
  const where = finding.bare === true ? "" : showPath(finding.path);
  return where === "" ? finding.message : `${where}: ${finding.message}`;
}

function valueAt(data: unknown, path: readonly PropertyKey[]): unknown {
  let value = data;
  for (const step of path) {
    if (value === null || typeof value !== "object") return undefined;
    value = (value as Record<PropertyKey, unknown>)[step];
  }
  return value;
}

function kindOf(value: unknown): string {
  if (value === null || value === undefined) return "nothing";
  if (Array.isArray(value)) return "a list";
  if (typeof value === "object") return "a mapping";
  return typeof value === "string" ? "text" : `a ${typeof value}`;
}

const EXPECTED: Readonly<Record<string, string>> = {
  string: "text",
  number: "a number",
  int: "a whole number",
  boolean: "true or false",
  array: "a list",
  object: "a mapping",
  record: "a mapping",
};

/** Keys that look like a number of seconds: what a drill must never be judged by. */
const ABSOLUTE_TIME = /(^|_)(seconds?|secs?|ms|millis|minutes?|time|duration)($|_)/;

function unknownKey(key: string, parent: unknown, path: readonly PathStep[]): string {
  const inDrill =
    path.at(-1) === "timing" ||
    (parent !== null && typeof parent === "object" && "type" in parent && parent.type === "drill");
  if (inDrill && ABSOLUTE_TIME.test(key)) {
    return `"${key}" is an absolute time; a drill gives max_ratio or min_ratio against a baseline measured in the same yard (docs/BUILD.md, decisions log, 2026-11-28)`;
  }
  if (key === "fail" && path.includes("antipatterns")) {
    return 'unknown key "fail": a check that detects an antipattern has no sentence of its own; the antipattern\'s "message" is what is shown';
  }
  return `unknown key "${key}"`;
}

function sizeMessage(issue: z.core.$ZodIssueTooSmall | z.core.$ZodIssueTooBig, value: unknown) {
  const small = issue.code === "too_small";
  const bound = String(small ? issue.minimum : issue.maximum);
  const word = small ? "at least" : "at most";
  if (Array.isArray(value)) {
    const items = bound === "1" ? "item" : "items";
    return `needs ${word} ${bound} ${items}, has ${value.length}`;
  }
  if (typeof value === "string") return `needs ${word} ${bound} characters, has ${value.length}`;
  return `must be ${word} ${bound}, is ${String(value)}`;
}

/** zod's own wording starts like this; a message we wrote ourselves is kept as it is. */
const ZOD_WORDING = /^(Invalid|Too |Unrecognized)/;

/** Turns zod's issues into findings written for someone editing YAML, not TypeScript. */
export function findingsFromZod(error: z.ZodError, data: unknown): Finding[] {
  const findings: Finding[] = [];
  // A value of the wrong kind is one mistake. zod may go on to measure it anyway ("too short"),
  // and that second sentence would only confuse.
  const wrongKind = new Set(
    error.issues
      .filter((issue) => issue.code === "invalid_type")
      .map((issue) => JSON.stringify(issue.path)),
  );
  for (const issue of error.issues) {
    const path = issue.path.filter((step) => typeof step !== "symbol");
    const value = valueAt(data, path);
    const ours = !ZOD_WORDING.test(issue.message);
    const absent = value === undefined && path.length > 0;
    if (issue.code !== "invalid_type" && wrongKind.has(JSON.stringify(issue.path))) continue;
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        findings.push({ path, message: unknownKey(key, value, path), hint: { key } });
      }
    } else if (absent && (issue.code === "invalid_type" || issue.code === "invalid_value")) {
      // A missing key is reported on the mapping that should hold it.
      const key = String(path.at(-1) ?? "");
      const reason = key === "fail" ? ": every check carries the sentence shown when it fails" : "";
      findings.push({ path: path.slice(0, -1), message: `missing "${key}"${reason}` });
    } else if (ours) {
      findings.push({ path, message: issue.message });
    } else if (issue.code === "invalid_type") {
      const expected = EXPECTED[issue.expected] ?? issue.expected;
      findings.push({ path, message: `must be ${expected}, not ${kindOf(value)}` });
    } else if (issue.code === "invalid_value") {
      const allowed = issue.values.map(String).join(", ");
      findings.push({ path, message: `${JSON.stringify(value)} is not one of: ${allowed}` });
    } else if (issue.code === "invalid_union" && "options" in issue) {
      const allowed = (issue.options as readonly unknown[]).map(String).join(", ");
      const shown = value === undefined ? "is missing; it is" : `${JSON.stringify(value)} is not`;
      findings.push({ path, message: `${shown} one of: ${allowed}` });
    } else if (issue.code === "too_small" || issue.code === "too_big") {
      findings.push({ path, message: sizeMessage(issue, value) });
    } else if (issue.code === "invalid_key") {
      findings.push({ path, message: issue.issues[0]?.message ?? "is not a valid key" });
    } else {
      findings.push({ path, message: issue.message });
    }
  }
  return findings;
}
