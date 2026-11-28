/**
 * Reads one YAML file and remembers where everything was, so that a finding about
 * `setup[2].run.name` can be reported with the line a level writer has to go to.
 */
import {
  isAlias,
  isMap,
  isScalar,
  isSeq,
  LineCounter,
  parseDocument,
  Scalar,
  visit,
  type Document,
  type Node,
} from "yaml";

export type PathStep = string | number;

export interface LineHint {
  /** Point at this key of the mapping the path leads to (for an unknown key). */
  readonly key?: string;
  /** Point at this character of the string the path leads to (for a finding inside long text). */
  readonly offset?: number;
}

export interface ParsedYaml {
  /** The file as plain data, or undefined when it could not be read as YAML at all. */
  readonly data: unknown;
  /** What the YAML parser itself objected to. When this is not empty, `data` is undefined. */
  readonly problems: readonly { readonly line: number; readonly message: string }[];
  /** The line of the value at a path, or of the nearest thing above it that exists. */
  lineOf(path: readonly PathStep[], hint?: LineHint): number;
}

/** The parser's message without its code frame: the caller prints the file and line itself. */
function firstLine(message: string): string {
  const line = message.split("\n")[0] ?? message;
  return line.replace(/ at line \d+, column \d+:?$/, "");
}

export function parseYaml(text: string): ParsedYaml {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter, prettyErrors: true });
  const lineAt = (node: unknown): number | undefined => {
    const start = (node as Node | null | undefined)?.range?.[0];
    return start === undefined ? undefined : lineCounter.linePos(start).line;
  };

  const problems: { line: number; message: string }[] = [...doc.errors, ...doc.warnings].map(
    (error) => ({
      line: error.linePos?.[0].line ?? 1,
      message: `YAML: ${firstLine(error.message)}`,
    }),
  );

  // `text: {{player.name}} ...` without quotes is, to YAML, a mapping whose key is a mapping.
  // It is the one mistake every level writer makes once, so it gets its own sentence.
  visit(doc, {
    Pair(_, pair) {
      if (isScalar(pair.key) || isAlias(pair.key)) return undefined;
      problems.push({
        line: lineAt(pair.key) ?? 1,
        message: "YAML: text that starts with {{ must be in quotes, or YAML reads it as a mapping",
      });
      return visit.SKIP;
    },
  });

  let data: unknown;
  if (problems.length === 0) {
    try {
      data = doc.toJS();
    } catch (error) {
      problems.push({ line: 1, message: `YAML: ${firstLine(String(error))}` });
    }
  }

  return {
    data: problems.length === 0 ? data : undefined,
    problems,
    lineOf: (path, hint) => locate(doc, lineAt, path, hint ?? {}),
  };
}

function keyOf(key: unknown): string | undefined {
  return isScalar(key) ? String(key.value) : undefined;
}

function locate(
  doc: Document,
  lineAt: (node: unknown) => number | undefined,
  path: readonly PathStep[],
  hint: LineHint,
): number {
  let node: unknown = doc.contents;
  let line = lineAt(node) ?? 1;
  for (const step of path) {
    if (isAlias(node)) node = node.resolve(doc);
    if (isMap(node)) {
      const pair = node.items.find((item) => keyOf(item.key) === String(step));
      if (!pair) return line;
      line = lineAt(pair.key) ?? line;
      node = pair.value;
    } else if (isSeq(node)) {
      const item: unknown = node.items[Number(step)];
      if (item === undefined) return line;
      line = lineAt(item) ?? line;
      node = item;
    } else {
      return line;
    }
  }
  if (hint.key !== undefined && isMap(node)) {
    const pair = node.items.find((item) => keyOf(item.key) === hint.key);
    return lineAt(pair?.key) ?? line;
  }
  // In a literal block (`key: |`) each line of the value is one line of the file, starting on
  // the line after the key, so a finding inside long text can name its own line.
  if (
    hint.offset !== undefined &&
    isScalar(node) &&
    node.type === Scalar.BLOCK_LITERAL &&
    typeof node.value === "string"
  ) {
    const header = lineAt(node) ?? line;
    return header + 1 + (node.value.slice(0, hint.offset).split("\n").length - 1);
  }
  return line;
}
