import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { formatIssue, loadLevels, type LevelIssue } from "../../src/index.js";
import { expectationsUnder, FIXTURES, type Expectation } from "./helpers.js";

const INVALID = join(FIXTURES, "invalid");
const CH1 = join(INVALID, "ch01-gonda-junction");

function issuesOf(dir: string, checkFiles: boolean): readonly LevelIssue[] {
  const result = loadLevels(dir, { checkFiles });
  expect(result.ok).toBe(false);
  return result.issues;
}

/** Pairs every expectation with one issue; returns what is left over on either side. */
function match(issues: readonly LevelIssue[], expected: readonly Expectation[]) {
  const unclaimed = [...issues];
  const missing: Expectation[] = [];
  for (const want of expected) {
    const index = unclaimed.findIndex(
      (issue) =>
        issue.file === want.file && issue.line === want.line && issue.message.includes(want.text),
    );
    if (index === -1) missing.push(want);
    else unclaimed.splice(index, 1);
  }
  return { missing, unexpected: unclaimed.map(formatIssue) };
}

// Two faults sit where no file can carry an expect comment.
const WITHOUT_A_FILE: Expectation[] = [
  { file: join(INVALID, "chapter-five"), line: 1, text: "is not a chapter folder" },
  {
    file: join(INVALID, "ch05-aligarh-junction", "chapter.yaml"),
    line: 1,
    text: "is missing: every chapter folder has a chapter.yaml",
  },
];

describe("the invalid fixtures", () => {
  const issues = issuesOf(INVALID, false);
  const expected = [...expectationsUnder(INVALID), ...WITHOUT_A_FILE];

  test("every fault is reported with its file, its line and its sentence, and nothing else is", () => {
    expect(match(issues, expected)).toEqual({ missing: [], unexpected: [] });
    expect(issues).toHaveLength(expected.length);
  });

  // The fourteen the spec names, each by its fixture. A fixture holds exactly one fault, so the
  // expect comments in it are the whole of what may be reported for that file.
  test.each([
    ["an unknown key", "01-unknown-key.yaml", 'unknown key "detach"'],
    ["a latest image", "02-latest-image.yaml", 'uses the tag "latest"'],
    ["a bad id", "03-bad-id.yaml", "is not a level id"],
    ["an unknown cast member", "04-unknown-cast.yaml", "is not in the cast"],
    ["a missing fail", "05-missing-fail.yaml", 'missing "fail"'],
    ["a port out of range", "06-port-out-of-range.yaml", "is outside 8080 to 8099"],
    ["a bad name prefix", "07-bad-name-prefix.yaml", "must start with sp- or dnr-"],
    ["an unknown template variable", "08-unknown-template.yaml", "unknown template variable"],
    [
      "an antipattern without a solution",
      "09-antipattern-without-solution.yaml",
      "no solution for",
    ],
    ["an absolute drill time", "10-absolute-drill-time.yaml", "is an absolute time"],
    ["a missing docs link", "11-missing-docs.yaml", 'missing "docs"'],
    ["a level not listed in its chapter", "12-not-listed.yaml", "is not listed in"],
    ["a duplicate id", "14-duplicate-id.yaml", "duplicate level id"],
    [
      "a wrong Compose project",
      "15-wrong-compose-project.yaml",
      "must be seatpakki or start with dnr-",
    ],
  ])("%s fails with the expected message and a line number", (_, name, text) => {
    const file = join(CH1, name);
    const mine = issues.filter((issue) => issue.file === file);
    const wanted = expected.filter((want) => want.file === file);
    expect(wanted.length).toBeGreaterThan(0);
    expect(mine).toHaveLength(wanted.length);
    const hit = mine.find((issue) => issue.message.includes(text));
    expect(hit, `no issue with "${text}" for ${name}`).toBeDefined();
    expect(wanted.map((want) => want.line)).toContain(hit?.line);
    expect(formatIssue(hit as LevelIssue)).toMatch(/\.yaml:\d+: \S/);
  });

  test("there are well over fourteen faulty files", () => {
    expect(new Set(expected.map((want) => want.file)).size).toBeGreaterThanOrEqual(40);
  });

  test("a finding inside a block of text names the line of the text, not of its key", () => {
    const file = join(CH1, "42-template-in-long-text.yaml");
    const [issue] = issues.filter((item) => item.file === file);
    const want = expected.find((item) => item.file === file);
    expect(issue?.line).toBe(want?.line);
    expect(issue?.message).toContain("{{player.nmae}}");
  });

  test("issues come sorted by file, then by line", () => {
    const keys = issues.map((issue) => [issue.file, issue.line] as const);
    const sorted = [...keys].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
    expect(keys).toEqual(sorted);
  });
});

describe("files a level names", () => {
  const dir = join(FIXTURES, "files", "levels");

  test("a solution or a source that is not on disk is an error, found from the cast file's place", () => {
    const issues = issuesOf(dir, true);
    expect(match(issues, expectationsUnder(dir))).toEqual({ missing: [], unexpected: [] });
    expect(issues).toHaveLength(2);
  });

  test("the check can be switched off, as it is for the example levels", () => {
    expect(loadLevels(dir, { checkFiles: false }).ok).toBe(true);
  });

  test("with another game folder, the files that were found are missing too", () => {
    const issues = issuesOf(dir, true);
    const elsewhere = loadLevels(dir, { root: FIXTURES });
    expect(elsewhere.issues.length).toBeGreaterThan(issues.length);
  });
});

describe("what is not a levels directory", () => {
  test("a path that is not a directory", () => {
    const result = loadLevels(join(FIXTURES, "cast.yaml"));
    expect(result.issues.map((issue) => issue.message)).toEqual(["is not a directory"]);
  });

  test("a cast file that does not exist", () => {
    const result = loadLevels(join(FIXTURES, "valid"), {
      castFile: join(FIXTURES, "nobody.yaml"),
      checkFiles: false,
    });
    expect(result.issues.map((issue) => issue.message)).toEqual(["no such cast file"]);
  });
});
