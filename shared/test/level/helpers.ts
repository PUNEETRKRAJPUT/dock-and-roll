import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const REPO = join(import.meta.dirname, "..", "..", "..");
export const EXAMPLES = join(REPO, "levels", "_examples");
export const FIXTURES = join(import.meta.dirname, "fixtures");

/** One `# expect: <text>` comment in a fixture: the validator must report this, on this line. */
export interface Expectation {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

/**
 * The fixtures say themselves what must be reported and where: a comment `# expect: <text>` on
 * the line the issue has to point at. Two comments on one line mean two issues on that line.
 */
export function expectationsUnder(dir: string): Expectation[] {
  const found: Expectation[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".yaml")) continue;
    const file = join(entry.parentPath, entry.name);
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((text, index) => {
        for (const part of text.split("# expect: ").slice(1)) {
          found.push({ file, line: index + 1, text: part.trim() });
        }
      });
  }
  return found;
}
