/**
 * The shapes of the names a level file may use: level ids, Docker object names, image references,
 * memory sizes, paths and inspect paths. Pure functions. A "...Problem" function returns one
 * sentence that says what is wrong, or null when the value is fine.
 */

const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";

/** `ch<N>-<NN>-<slug>` or `chf-<NN>-<slug>`. */
const LEVEL_ID = new RegExp(`^(ch(?:\\d{1,2}|f))-(\\d{2})-(${SLUG})$`);
/** A level file inside a chapter folder: `<NN>-<slug>.yaml`. */
const LEVEL_FILE = new RegExp(`^(\\d{2}-${SLUG})\\.yaml$`);
/** A chapter folder: `ch<NN>-<slug>` with two digits, or `chf-<slug>` for the finale. */
const CHAPTER_FOLDER = new RegExp(`^ch(\\d{2}|f)-${SLUG}$`);

export interface LevelIdParts {
  readonly chapter: string;
  readonly number: string;
  readonly slug: string;
}

export function parseLevelId(id: string): LevelIdParts | null {
  const match = LEVEL_ID.exec(id);
  if (!match) return null;
  return { chapter: match[1] ?? "", number: match[2] ?? "", slug: match[3] ?? "" };
}

/** `05-logs.yaml` gives `05-logs`; anything that is not a level file name gives null. */
export function levelFileStem(fileName: string): string | null {
  return LEVEL_FILE.exec(fileName)?.[1] ?? null;
}

/** `ch04-tundla-junction` gives `ch4`, `chf-shimla` gives `chf`; other names give null. */
export function chapterOfFolder(folderName: string): string | null {
  const part = CHAPTER_FOLDER.exec(folderName)?.[1];
  if (part === undefined) return null;
  return part === "f" ? "chf" : `ch${Number(part)}`;
}

// ---- Docker object names ------------------------------------------------------------------

const NAME_BODY = "[a-z0-9][a-z0-9_.-]*";
const CREATED_NAME = new RegExp(`^(?:sp|dnr)-${NAME_BODY}$`);
const KNOWN_NAME = new RegExp(`^(?:(?:sp|dnr)-|seatpakki[-_])${NAME_BODY}$`);
const DNR_PROJECT = /^dnr-[a-z0-9][a-z0-9_-]*$/;

/** A name the game creates in setup: only `sp-*` (the learner's side) or `dnr-*` (game-owned). */
export function createdNameProblem(name: string): string | null {
  return CREATED_NAME.test(name) ? null : `"${name}" must start with sp- or dnr-`;
}

/**
 * A name a check may look at: what setup or the learner made (`sp-*`, `dnr-*`) or what Compose
 * made for the learner's project (`seatpakki-search-api-1`, `seatpakki_default`).
 */
export function knownNameProblem(name: string): string | null {
  return KNOWN_NAME.test(name)
    ? null
    : `"${name}" must start with sp-, dnr- or seatpakki (the names the game and the learner use)`;
}

export function composeProjectProblem(project: string): string | null {
  return project === "seatpakki" || DNR_PROJECT.test(project)
    ? null
    : `"${project}" is not allowed; a Compose project must be seatpakki or start with dnr-`;
}

// ---- image references ---------------------------------------------------------------------

const IMAGE_PART = "[a-z0-9]+(?:[._-]+[a-z0-9]+)*";
const IMAGE_REF = new RegExp(
  // A ":<digits>" right after the first part is a registry port only when a "/" follows it;
  // otherwise it is a tag (alpine:3 is a tag, localhost:5000/alpine has a port).
  `^(${IMAGE_PART}(?::\\d+(?=/))?(?:/${IMAGE_PART})*)(?::(\\w[\\w.-]{0,127}))?(?:@(sha256:[a-f0-9]{64}))?$`,
);

export interface ImageRef {
  readonly name: string;
  readonly tag: string | undefined;
  readonly digest: string | undefined;
}

export function parseImageRef(ref: string): ImageRef | null {
  const match = IMAGE_REF.exec(ref);
  if (!match) return null;
  return { name: match[1] ?? "", tag: match[2], digest: match[3] };
}

export function imageRefProblem(ref: string): string | null {
  return parseImageRef(ref) ? null : `"${ref}" is not an image reference`;
}

/** Every image a level names is pinned: a digest, or a tag that is not `latest`. */
export function pinnedImageProblem(ref: string): string | null {
  const image = parseImageRef(ref);
  if (!image) return `"${ref}" is not an image reference`;
  if (image.digest !== undefined) return null;
  if (image.tag === undefined) {
    return `image "${ref}" has no tag; pin a version tag or a digest`;
  }
  if (image.tag === "latest") {
    return `image "${ref}" uses the tag "latest"; pin a version tag or a digest`;
  }
  return null;
}

/** Images that are built locally and so are never pulled: the learner's and the game's own. */
export function isLocalImage(ref: string): boolean {
  return ref.startsWith("sp/") || ref.startsWith("dnr/");
}

// ---- memory -------------------------------------------------------------------------------

/** `32m` or `1g`, as `docker run --memory` takes it. Returns mebibytes, or null. */
export function parseMemory(text: string): number | null {
  const match = /^([1-9]\d*)([mg])$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * (match[2] === "g" ? 1024 : 1);
}

/** The docs give 6m as the smallest value `--memory` takes; 2g is the yard's own ceiling. */
export const MEMORY_MIN_MB = 6;
export const MEMORY_MAX_MB = 2048;

export function memoryProblem(text: string): string | null {
  const mb = parseMemory(text);
  if (mb === null) return `"${text}" is not a memory size; write a number and m or g, like 64m`;
  if (mb < MEMORY_MIN_MB) return `"${text}" is under 6m, the smallest limit Docker accepts`;
  if (mb > MEMORY_MAX_MB) return `"${text}" is more than the whole yard has (2g)`;
  return null;
}

// ---- ports --------------------------------------------------------------------------------

export const PORT_FIRST = 8080;
export const PORT_LAST = 8099;

export function learnerPortProblem(port: number): string | null {
  return Number.isInteger(port) && port >= PORT_FIRST && port <= PORT_LAST
    ? null
    : `port ${port} is outside ${PORT_FIRST} to ${PORT_LAST}`;
}

export interface PortMapping {
  readonly hostIp: string | undefined;
  readonly host: number;
  readonly container: number;
  readonly protocol: "tcp" | "udp";
}

/** `8080:80`, `127.0.0.1:8080:80` or `8080:80/udp`: the forms of `docker run -p`. */
export function parsePortMapping(text: string): PortMapping | null {
  const match = /^(?:(127\.0\.0\.1|0\.0\.0\.0):)?(\d{1,5}):(\d{1,5})(?:\/(tcp|udp))?$/.exec(text);
  if (!match) return null;
  return {
    hostIp: match[1],
    host: Number(match[2]),
    container: Number(match[3]),
    protocol: match[4] === "udp" ? "udp" : "tcp",
  };
}

// ---- paths --------------------------------------------------------------------------------

export type TopFolder = "workspace" | "services" | "solutions";

/** A path a level names is relative to the game folder and stays inside one top folder. */
export function pathProblem(value: string, top: TopFolder): string | null {
  if (value.includes("{{")) return "a path cannot hold a template";
  const parts = value.split("/");
  if (value.includes("\\") || parts[0] !== top || parts.length < 2) {
    return `"${value}" must be a path under ${top}/, written with forward slashes`;
  }
  if (parts.some((part) => part === "" || part === "." || part === "..")) {
    return `"${value}" must be a plain path under ${top}/: no "..", no "." and no empty part`;
  }
  return null;
}

// ---- targets ------------------------------------------------------------------------------

export const TARGET_KINDS = ["container", "image", "network", "volume", "compose"] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

export interface Target {
  readonly kind: TargetKind;
  readonly name: string;
}

/** `container/sp-web`, `image/sp/search-api:2`, `compose/seatpakki`: kind, a slash, the name. */
export function parseTarget(value: string): Target | null {
  const slash = value.indexOf("/");
  if (slash <= 0) return null;
  const kind = TARGET_KINDS.find((known) => known === value.slice(0, slash));
  const name = value.slice(slash + 1);
  if (kind === undefined || name === "") return null;
  return { kind, name };
}

export function targetProblem(value: string, kinds: readonly TargetKind[]): string | null {
  const target = parseTarget(value);
  if (!target || !kinds.includes(target.kind)) {
    return `"${value}" must be ${kinds.map((kind) => `${kind}/<name>`).join(" or ")}`;
  }
  if (target.kind === "image") return imageRefProblem(target.name);
  if (target.kind === "compose") return composeProjectProblem(target.name);
  return knownNameProblem(target.name);
}

// ---- data paths ---------------------------------------------------------------------------

export type DataPath = readonly (string | number)[];

/**
 * A path into a JSON document (what `docker inspect` prints, a parsed Compose file):
 * `State.Status`, `Mounts[0].Name`, `Config.Labels["com.example.team"]`. A key that holds a dot,
 * a slash or a space goes in `["..."]`. Returns the steps, or null if the text is not a path.
 */
export function parseDataPath(text: string): DataPath | null {
  const steps: (string | number)[] = [];
  let rest = text;
  let first = true;
  while (rest !== "") {
    const index = /^\[(\d+)\]/.exec(rest);
    const quoted = /^\["([^"]+)"\]/.exec(rest);
    const plain = (first ? /^([A-Za-z0-9_-]+)/ : /^\.([A-Za-z0-9_-]+)/).exec(rest);
    const match = index ?? quoted ?? plain;
    if (!match) return null;
    steps.push(index ? Number(index[1]) : (match[1] ?? ""));
    rest = rest.slice(match[0].length);
    first = false;
  }
  return steps.length > 0 ? steps : null;
}

export function dataPathProblem(text: string): string | null {
  if (parseDataPath(text)) return null;
  const hint = text.startsWith(".") ? "; drop the leading dot" : "";
  return `"${text}" is not a path; write State.Status, Mounts[0].Name or Labels["a.b"]${hint}`;
}
