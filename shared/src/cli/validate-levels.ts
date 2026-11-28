/**
 * `pnpm levels:validate [dir]`: checks a levels directory and says what is wrong, one line for
 * each problem, as `path/to/file.yaml:LINE: message`. Exit 0 with a one-line summary when the
 * directory is clean, 1 when it has problems, 2 when the command itself was written wrongly.
 */
import { basename, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

import { formatIssue } from "../level/issues.js";
import { loadLevels } from "../level/load.js";

const USAGE = `usage: pnpm levels:validate [dir] [options]

  dir                 the levels directory to check (default: levels)

  --skip-files        do not check that solutions and copy_to_workspace sources exist
  --check-files       check them even in a directory whose name starts with "_"
  --root <dir>        the game folder that holds solutions/ and services/
                      (default: the parent of the folder the cast file is in)
  --cast <file>       the cast file (default: cast.yaml in dir, or in the nearest parent)
  -h, --help          show this text`;

function fail(message: string): never {
  console.error(`levels:validate: ${message}\n\n${USAGE}`);
  process.exit(2);
}

function parse() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        "skip-files": { type: "boolean", default: false },
        "check-files": { type: "boolean", default: false },
        root: { type: "string" },
        cast: { type: "string" },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

/** Paths are printed from where the command was run, so an editor can open them. */
function fromHere(file: string): string {
  const path = relative(process.cwd(), resolve(file));
  return path.startsWith("..") ? file : path;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

const { values, positionals } = parse();
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}
if (positionals.length > 1) fail("give one directory");
if (values["skip-files"] && values["check-files"]) fail("--skip-files and --check-files disagree");

const dir = positionals[0] ?? "levels";
// A directory such as levels/_examples holds samples of the format, not levels of the game:
// they have no solutions on disk, so those are not looked for unless asked.
const checkFiles =
  values["check-files"] || !(values["skip-files"] || basename(dir).startsWith("_"));

const result = loadLevels(dir, {
  checkFiles,
  ...(values.root === undefined ? {} : { root: values.root }),
  ...(values.cast === undefined ? {} : { castFile: values.cast }),
});

if (result.ok) {
  const { chapters, levels, cast } = result.set;
  const note = checkFiles ? "" : " (solution and source files not checked)";
  console.log(
    `levels:validate: ${fromHere(dir)} is valid: ${plural(chapters.length, "chapter")}, ${plural(levels.length, "level")}, ${plural(cast.length, "cast member")}${note}`,
  );
} else {
  for (const issue of result.issues) {
    console.error(formatIssue({ ...issue, file: fromHere(issue.file) }));
  }
  const files = new Set(result.issues.map((issue) => issue.file)).size;
  console.error(
    `levels:validate: ${plural(result.issues.length, "problem")} in ${plural(files, "file")} under ${fromHere(dir)}`,
  );
  process.exit(1);
}
