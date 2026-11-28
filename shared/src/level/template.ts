/**
 * Template variables in level text: `{{player.name}}`, `{{player.id}}`, `{{plant.<key>}}` and
 * `{{port.<n>}}`.
 *
 * Level text is full of other double braces that are not ours: `docker inspect --format
 * '{{.State.Status}}'`, `{{json .Config}}`, `{{end}}`, and `${{ github.ref }}` in a workflow. So
 * a pair of braces is a game variable only when it holds a bare name (letters, digits and dots,
 * not starting with a dot) and is not preceded by `$`. Everything else is left exactly as it is.
 * A bare name that is not one of the four forms above is an error, so a typo such as
 * `{{player.nmae}}` never reaches a learner.
 */

const BRACES = /(\$?)\{\{([^{}]*)\}\}/g;
const BARE_NAME = /^\s*([A-Za-z_][\w-]*(?:\.[\w-]+)*)\s*$/;
/** Go template actions that are a bare word. They belong to Docker's `--format`, not to us. */
const GO_WORDS: ReadonlySet<string> = new Set(["end", "else", "break", "continue"]);

export interface TemplateUse {
  /** The variable, without braces: `plant.booking`. */
  readonly name: string;
  /** Where the opening braces start in the text. */
  readonly index: number;
}

/** Every game variable used in a text, in order. */
export function templateUses(text: string): TemplateUse[] {
  const uses: TemplateUse[] = [];
  for (const match of text.matchAll(BRACES)) {
    if (match[1] === "$") continue;
    const name = BARE_NAME.exec(match[2] ?? "")?.[1];
    if (name === undefined || GO_WORDS.has(name)) continue;
    uses.push({ name, index: match.index });
  }
  return uses;
}

/** What a level may refer to: the keys it plants in setup and the ports it asks for. */
export interface KnownVariables {
  readonly plants: readonly string[];
  readonly ports: readonly number[];
}

export function templateProblem(name: string, known: KnownVariables): string | null {
  if (name === "player.name" || name === "player.id") return null;
  const [scope, key, ...extra] = name.split(".");
  if (scope === "plant" && key !== undefined && extra.length === 0) {
    if (known.plants.includes(key)) return null;
    const planted = known.plants.length > 0 ? known.plants.join(", ") : "nothing";
    return `unknown template variable {{${name}}}; this level plants: ${planted}`;
  }
  if (scope === "port" && key !== undefined && extra.length === 0) {
    if (known.ports.some((port) => String(port) === key)) return null;
    const asked = known.ports.length > 0 ? known.ports.join(", ") : "none";
    return `unknown template variable {{${name}}}; needs.ports lists: ${asked}`;
  }
  return `unknown template variable {{${name}}}; the variables are player.name, player.id, plant.<key> and port.<n>`;
}

/** The values the engine fills in when it shows a level or runs its setup. */
export interface TemplateContext {
  readonly player: { readonly name: string; readonly id: string };
  /** Planted values by key. */
  readonly plant: Readonly<Record<string, string>>;
  /** The real host port for each port the level asked for, by the number the level wrote. */
  readonly port: Readonly<Record<string, number>>;
}

export class TemplateError extends Error {
  override readonly name = "TemplateError";
}

function lookUp(name: string, context: TemplateContext): string | undefined {
  if (name === "player.name") return context.player.name;
  if (name === "player.id") return context.player.id;
  const [scope, key, ...extra] = name.split(".");
  if (key === undefined || extra.length > 0) return undefined;
  if (scope === "plant" && Object.hasOwn(context.plant, key)) return context.plant[key];
  if (scope === "port" && Object.hasOwn(context.port, key)) return String(context.port[key]);
  return undefined;
}

/**
 * Fills in the game variables of one text. A variable with no value throws: validation has
 * already rejected unknown names, so a missing value is a bug in the caller, not in the level.
 */
export function renderTemplate(text: string, context: TemplateContext): string {
  return text.replace(BRACES, (whole: string, dollar: string, inner: string) => {
    if (dollar === "$") return whole;
    const name = BARE_NAME.exec(inner)?.[1];
    if (name === undefined || GO_WORDS.has(name)) return whole;
    const value = lookUp(name, context);
    if (value === undefined) throw new TemplateError(`no value for {{${name}}}`);
    return value;
  });
}

/** Fills in every string inside a value (a whole level, one setup action) and returns a copy. */
export function renderDeep<T>(value: T, context: TemplateContext): T {
  const render = (item: unknown): unknown => {
    if (typeof item === "string") return renderTemplate(item, context);
    if (Array.isArray(item)) return item.map(render);
    if (item !== null && typeof item === "object") {
      return Object.fromEntries(Object.entries(item).map(([key, inner]) => [key, render(inner)]));
    }
    return item;
  };
  return render(value) as T;
}
