/**
 * Reads a levels directory from disk, checks every file and the links between files, and
 * returns either the whole set, typed and frozen, or the list of what is wrong.
 *
 * The layout it expects:
 *
 *   levels/cast.yaml
 *   levels/ch01-gonda-junction/chapter.yaml
 *   levels/ch01-gonda-junction/05-logs-mein-sab-likha-hai.yaml    (id: ch1-05-logs-mein-...)
 *
 * This is the only module of the level code that touches the file system.
 */
import type { z } from "zod";

import {
  findingMessage,
  findingsFromZod,
  formatIssue,
  type Finding,
  type LevelIssue,
} from "./issues.js";
import { chapterOfFolder, levelFileStem } from "./names.js";
import { isChapterId, routeIndex } from "./route.js";
import { chapterFindings, levelFindings, solutionPaths } from "./rules.js";
import {
  castSchema,
  chapterSchema,
  levelSchema,
  type CastMember,
  type Chapter,
  type Level,
} from "./schema.js";
import { parseYaml, type ParsedYaml } from "./yaml.js";

// Node's modules are fetched when the loader is called, not imported at the top of the file.
// The package has one entry point and the UI imports it too; a static `import "node:fs"` here
// makes the browser build warn about a module it then throws away.
const fs = () => process.getBuiltinModule("node:fs");
const path = () => process.getBuiltinModule("node:path");

export interface LoadOptions {
  /** The cast file. Default: `cast.yaml` in the levels directory, or in the nearest parent. */
  readonly castFile?: string;
  /**
   * The game folder, which holds `solutions/` and `services/`. Default: the parent of the folder
   * the cast file is in (the cast lives in `levels/`, and `levels/` sits in the game folder).
   */
  readonly root?: string;
  /**
   * Check that every solution a level names, and every `copy_to_workspace` source, is on disk.
   * Default true. The engine turns it off (solutions are not in its container), and so do the
   * example levels, which have no solutions.
   */
  readonly checkFiles?: boolean;
}

/** A level set, deeply frozen: nothing that loads it can change it by accident. */
export interface LevelSet {
  /** The directory it was read from. */
  readonly dir: string;
  readonly cast: readonly CastMember[];
  /** In route order. */
  readonly chapters: readonly Chapter[];
  /** In play order: chapter by chapter, each in the order its chapter lists. */
  readonly levels: readonly Level[];
  readonly byId: Readonly<Record<string, Level>>;
  /** The file each level and each chapter came from, by id. */
  readonly files: Readonly<Record<string, string>>;
}

export type LoadResult =
  | { readonly ok: true; readonly set: LevelSet; readonly issues: readonly [] }
  | { readonly ok: false; readonly issues: readonly LevelIssue[] };

export class LevelLoadError extends Error {
  override readonly name = "LevelLoadError";
  readonly issues: readonly LevelIssue[];

  constructor(issues: readonly LevelIssue[]) {
    super(`the levels have ${issues.length} problem(s):\n${issues.map(formatIssue).join("\n")}`);
    this.issues = issues;
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

function findUp(start: string, name: string): string | undefined {
  let folder = path().resolve(start);
  for (;;) {
    const candidate = path().join(folder, name);
    if (fs().existsSync(candidate)) return candidate;
    const parent = path().dirname(folder);
    if (parent === folder) return undefined;
    folder = parent;
  }
}

/** The names in a folder that pass a test, sorted, so that results never depend on the disk. */
function namesIn(folder: string, keep: (entry: { isFile(): boolean; name: string }) => boolean) {
  return fs()
    .readdirSync(folder, { withFileTypes: true })
    .filter(keep)
    .map((entry) => entry.name)
    .sort();
}

interface ReadFile<T> {
  readonly file: string;
  readonly yaml: ParsedYaml;
  /** Present when the file fits its schema. */
  readonly value: T | undefined;
}

/** The `id` a file declares, even when the rest of the file is broken. */
function declaredId(read: ReadFile<unknown>): string | undefined {
  const data = read.yaml.data;
  if (data === null || typeof data !== "object" || !("id" in data)) return undefined;
  return typeof data.id === "string" ? data.id : undefined;
}

/** One run of the loader: what it was asked, what it has found, what is wrong so far. */
class Loading {
  readonly issues: LevelIssue[] = [];
  readonly chapters: Chapter[] = [];
  readonly levelsOf = new Map<string, Level[]>();
  readonly files: Record<string, string> = {};
  /** Who declared each id first, to name the other file when an id comes twice. */
  private readonly owners = new Map<string, string>();

  constructor(
    private readonly dir: string,
    private readonly root: string,
    private readonly checkFiles: boolean,
    /** Undefined when the cast file could not be read. */
    private readonly castIds: readonly string[] | undefined,
  ) {}

  add(file: string, line: number, message: string): void {
    this.issues.push({ file, line, message });
  }

  addFindings(read: ReadFile<unknown>, findings: readonly Finding[]): void {
    for (const finding of findings) {
      this.add(read.file, read.yaml.lineOf(finding.path, finding.hint), findingMessage(finding));
    }
  }

  /** Reads one file and holds it against its schema. Schema findings are reported here. */
  read<S extends z.ZodType>(file: string, schema: S): ReadFile<z.output<S>> {
    const yaml = parseYaml(fs().readFileSync(file, "utf8"));
    const unread = { file, yaml, value: undefined };
    for (const problem of yaml.problems) this.add(file, problem.line, problem.message);
    if (yaml.problems.length > 0) return unread;
    if (yaml.data === null || yaml.data === undefined) {
      this.add(file, 1, "the file is empty");
      return unread;
    }
    const result = schema.safeParse(yaml.data);
    if (result.success) return { file, yaml, value: result.data };
    this.addFindings(unread, findingsFromZod(result.error, yaml.data));
    return unread;
  }

  /** An id belongs to one file. The second file to declare it is told about the first. */
  private claimId(read: ReadFile<unknown>, what: "level" | "chapter"): void {
    const id = declaredId(read);
    if (id === undefined) return;
    const owner = this.owners.get(`${what} ${id}`);
    if (owner === undefined) {
      this.owners.set(`${what} ${id}`, read.file);
      return;
    }
    const other = path().relative(this.dir, owner);
    this.addFindings(read, [
      { path: ["id"], message: `duplicate ${what} id "${id}"; it is also the id of ${other}` },
    ]);
  }

  private missingFiles(level: Level): Finding[] {
    const missing = (file: string) => !fs().existsSync(path().join(this.root, file));
    const findings: Finding[] = solutionPaths(level)
      .filter((item) => missing(item.file))
      .map((item) => ({ path: item.path, message: `"${item.file}" does not exist` }));
    level.setup.forEach((action, index) => {
      if ("copy_to_workspace" in action && missing(action.copy_to_workspace.from)) {
        findings.push({
          path: ["setup", index, "copy_to_workspace", "from"],
          message: `"${action.copy_to_workspace.from}" does not exist`,
        });
      }
    });
    return findings;
  }

  private readLevel(file: string, expectedId: string, chapter: string): Level | undefined {
    const read = this.read(file, levelSchema);
    this.claimId(read, "level");
    const level = read.value;
    if (!level) return undefined;
    const context = { expectedId, chapter, cast: this.castIds };
    this.addFindings(read, levelFindings(level, read.yaml.data, context));
    if (this.checkFiles) this.addFindings(read, this.missingFiles(level));
    return level;
  }

  private readChapter(file: string, folderChapter: string): ReadFile<Chapter> | undefined {
    if (!fs().existsSync(file)) {
      this.add(file, 1, "is missing: every chapter folder has a chapter.yaml");
      return undefined;
    }
    const read = this.read(file, chapterSchema);
    this.claimId(read, "chapter");
    if (read.value) {
      this.addFindings(read, chapterFindings(read.value, read.yaml.data, folderChapter));
    }
    return read;
  }

  /** One chapter folder: its chapter file, its level files, and whether the two agree. */
  readFolder(folder: string): void {
    const folderPath = path().join(this.dir, folder);
    const folderChapter = chapterOfFolder(folder);
    if (folderChapter === null || !isChapterId(folderChapter)) {
      this.add(
        folderPath,
        1,
        "is not a chapter folder; name it ch<NN>-<slug> with two digits (ch01-gonda-junction) or chf-<slug>, for chapters 0 to 14 and the finale",
      );
      return;
    }
    const chapterRead = this.readChapter(path().join(folderPath, "chapter.yaml"), folderChapter);
    const chapter = chapterRead?.value;

    const loaded = new Map<string, Level | undefined>();
    const yamlFiles = namesIn(
      folderPath,
      (entry) => entry.isFile() && /\.ya?ml$/.test(entry.name) && entry.name !== "chapter.yaml",
    );
    for (const name of yamlFiles) {
      const file = path().join(folderPath, name);
      const stem = levelFileStem(name);
      if (stem === null) {
        this.add(
          file,
          1,
          "is not a level file name; write <NN>-<slug>.yaml, like 05-logs-mein-sab-likha-hai.yaml",
        );
        continue;
      }
      // What the id must be comes from where the file is, never from what the file says.
      const expectedId = `${folderChapter}-${stem}`;
      loaded.set(expectedId, this.readLevel(file, expectedId, folderChapter));
      this.files[expectedId] = file;
      if (chapter && !chapter.levels.includes(expectedId)) {
        this.add(
          file,
          1,
          `level "${expectedId}" is not listed in its folder's chapter.yaml; every level file must be listed`,
        );
      }
    }

    if (!chapter || !chapterRead) return;
    const absent: Finding[] = [];
    chapter.levels.forEach((id, index) => {
      if (id.startsWith(`${chapter.id}-`) && !loaded.has(id)) {
        const name = `${id.slice(chapter.id.length + 1)}.yaml`;
        absent.push({
          path: ["levels", index],
          message: `no file for "${id}"; expected ${name} in this folder`,
        });
      }
    });
    this.addFindings(chapterRead, absent);
    this.chapters.push(chapter);
    this.files[chapter.id] = chapterRead.file;
    this.levelsOf.set(
      chapter.id,
      chapter.levels.flatMap((id) => loaded.get(id) ?? []),
    );
  }
}

/**
 * Loads and checks a levels directory. Folders whose name starts with `_` or `.` are skipped,
 * so `levels/_examples` is not part of the game; it is a levels directory of its own.
 */
export function loadLevels(dir: string, options: LoadOptions = {}): LoadResult {
  if (!fs().existsSync(dir) || !fs().statSync(dir).isDirectory()) {
    return { ok: false, issues: [{ file: dir, line: 1, message: "is not a directory" }] };
  }

  // The cast comes first: every chat thread is checked against it.
  const castFile = options.castFile ?? findUp(dir, "cast.yaml");
  const castPath = castFile ?? path().join(dir, "cast.yaml");
  const root = options.root ?? path().dirname(path().dirname(path().resolve(castPath)));
  const preface = new Loading(dir, root, false, undefined);
  let cast: readonly CastMember[] | undefined;
  if (castFile === undefined) {
    preface.add(castPath, 1, "no cast.yaml here or in any parent folder");
  } else if (!fs().existsSync(castFile)) {
    preface.add(castFile, 1, "no such cast file");
  } else {
    const read = preface.read(castFile, castSchema);
    const members = read.value?.cast;
    cast = members;
    members?.forEach((member, index) => {
      if (members.findIndex((other) => other.id === member.id) !== index) {
        preface.addFindings(read, [
          { path: ["cast", index, "id"], message: `duplicate cast id "${member.id}"` },
        ]);
      }
    });
  }

  // A cast that could not be read is one problem, reported once: it is not a reason to call
  // every speaker of every thread unknown, so the cast check is skipped (undefined).
  const loading = new Loading(
    dir,
    root,
    options.checkFiles ?? true,
    cast?.map((member) => member.id),
  );
  for (const folder of namesIn(dir, (entry) => !entry.isFile() && !/^[._]/.test(entry.name))) {
    if (fs().statSync(path().join(dir, folder)).isDirectory()) loading.readFolder(folder);
  }

  const issues = [...preface.issues, ...loading.issues];
  if (issues.length > 0) {
    issues.sort(
      (a, b) =>
        a.file.localeCompare(b.file) || a.line - b.line || a.message.localeCompare(b.message),
    );
    return { ok: false, issues };
  }

  const chapters = [...loading.chapters].sort((a, b) => routeIndex(a.id) - routeIndex(b.id));
  const levels = chapters.flatMap((chapter) => loading.levelsOf.get(chapter.id) ?? []);
  const set: LevelSet = {
    dir,
    cast: cast ?? [],
    chapters,
    levels,
    byId: Object.fromEntries(levels.map((level) => [level.id, level])),
    files: loading.files,
  };
  return { ok: true, set: deepFreeze(set), issues: [] };
}

/** The same, for a caller that cannot go on without levels: throws one error that lists all. */
export function loadLevelsOrThrow(dir: string, options: LoadOptions = {}): LevelSet {
  const result = loadLevels(dir, options);
  if (!result.ok) throw new LevelLoadError(result.issues);
  return result.set;
}
