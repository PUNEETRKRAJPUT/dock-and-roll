import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { FIXTURES, REPO } from "./helpers.js";

const CLI = join(REPO, "shared", "src", "cli", "validate-levels.ts");

/** Runs the command the way `pnpm levels:validate` does: from the repo root, through tsx. */
function run(...args: string[]) {
  const result = spawnSync(process.execPath, ["--import", "tsx", CLI, ...args], {
    cwd: REPO,
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

describe("levels:validate", { timeout: 30_000 }, () => {
  test("a clean directory: exit 0 and one line", () => {
    const { code, out, err } = run("levels/_examples");
    expect(err).toBe("");
    expect(code).toBe(0);
    expect(out.trim().split("\n")).toEqual([
      "levels:validate: levels/_examples is valid: 3 chapters, 3 levels, 11 cast members (solution and source files not checked)",
    ]);
  });

  test("a directory with problems: exit 1, one line each as file:line: message, then a count", () => {
    const { code, out, err } = run(join(FIXTURES, "invalid"), "--skip-files");
    expect(code).toBe(1);
    expect(out).toBe("");
    const lines = err.trim().split("\n");
    expect(lines.at(-1)).toMatch(/^levels:validate: \d+ problems in \d+ files under shared\/test/);
    for (const line of lines.slice(0, -1)) {
      expect(line).toMatch(/^shared\/test\/level\/fixtures\/invalid\/\S+:\d+: \S/);
    }
    expect(err).toContain(
      'shared/test/level/fixtures/invalid/ch01-gonda-junction/02-latest-image.yaml:8: needs.images[0]: image "alpine:latest" uses the tag "latest"',
    );
  });

  test("the examples do have no solutions on disk, which --check-files shows", () => {
    const { code, err } = run("levels/_examples", "--check-files");
    expect(code).toBe(1);
    expect(err).toContain("solutions.right:");
    expect(err).toContain("does not exist");
  });

  test("a command written wrongly: exit 2 and the usage", () => {
    const { code, err } = run("--no-such-flag");
    expect(code).toBe(2);
    expect(err).toContain("usage: pnpm levels:validate [dir]");
  });
});
