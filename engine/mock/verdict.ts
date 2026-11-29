/**
 * A verdict of a given kind for any level, made from the level file itself: the failure
 * sentence is the level's own `fail`, the antipattern is the level's own. Nothing is judged;
 * the mock only has to say what the real engine could say, in the contract's shape.
 */
import {
  renderTemplate,
  type ChecklistLine,
  type ImpactMetric,
  type ImpactRow,
  type Level,
  type TemplateContext,
  type Verdict,
  type VerdictCheck,
  type VerdictKind,
  type VerifierType,
} from "@dnr/shared";

interface CheckSource {
  readonly id: string;
  readonly type: VerifierType;
  /** The sentence the level gives for this check failing. */
  readonly fail: string;
}

/** The first `fail` sentence inside a value, looking depth first. */
function firstFail(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstFail(item);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (value === null || typeof value !== "object") return undefined;
  const entries = Object.entries(value);
  const own = entries.find(([key, item]) => key === "fail" && typeof item === "string");
  if (own !== undefined) return own[1] as string;
  return firstFail(entries.map(([, item]) => item as unknown));
}

/** Every check of a level, with the id the contract gives it: its place in `verify`. */
function checksOf(level: Level): CheckSource[] {
  return level.verify.flatMap((entry, index): CheckSource[] => {
    const fallback = `The ${entry.type} check did not pass.`;
    if ("checks" in entry) {
      return entry.checks.map((check, inner) => ({
        id: `${index}.${inner}`,
        type: entry.type,
        fail: firstFail(check) ?? fallback,
      }));
    }
    return [{ id: String(index), type: entry.type, fail: firstFail(entry) ?? fallback }];
  });
}

/** Check types that look for an object in the yard, and so can say "it is not there". */
const LOOKS_IN_THE_YARD: readonly VerifierType[] = ["state", "probe", "image", "build", "file"];

/** Made-up before and after figures, one pair for each thing a level can have measured. */
const MEASURED: Readonly<Record<ImpactMetric, readonly [number, number]>> = {
  image_mb: [1340, 182],
  build_seconds: [48.6, 2.9],
  stop_seconds: [10.2, 0.4],
  failed_requests: [37, 0],
  cold_start_failures: [2, 0],
  memory_mb: [512, 160],
};

export interface MockVerdictInput {
  readonly level: Level;
  readonly kind: VerdictKind;
  readonly attempt: number;
  readonly at: string;
  readonly context: TemplateContext;
  /** Events the mock has sent since this level was started. */
  readonly yardEvents: number;
  /** False when this level's checklist line and impact row were earned before. */
  readonly firstPass: boolean;
  readonly idealUnlocked: boolean;
}

/** The kinds a level can be given, in the order the mock cycles through them. */
export function kindsFor(level: Level): VerdictKind[] {
  return level.antipatterns.length > 0 ? ["wrong", "works_but_wrong", "right"] : ["wrong", "right"];
}

export function mockVerdict(input: MockVerdictInput): Verdict {
  const { level, kind, at, context, yardEvents } = input;
  // A sentence with a variable the mock has no value for is sent as the level wrote it.
  const fill = (text: string) => {
    try {
      return renderTemplate(text, context);
    } catch {
      return text;
    }
  };
  const sources = checksOf(level);
  const passed = (source: CheckSource): VerdictCheck => ({
    id: source.id,
    type: source.type,
    ok: true,
    message: "This check passed.",
    seconds: 0.1,
  });

  let checks = sources.map(passed);
  if (kind === "wrong") {
    const [first] = sources;
    const last = sources.at(-1);
    // With no event since the level started, a check that looks in the yard finds nothing:
    // that is the wrong-shell case, and every failed check says `not_found`.
    const sawNothing =
      yardEvents === 0 && first !== undefined && LOOKS_IN_THE_YARD.includes(first.type);
    checks = sources.map((source): VerdictCheck => {
      if (source === first) {
        return {
          id: source.id,
          type: source.type,
          ok: false,
          message: fill(source.fail),
          seconds: 0.1,
          ...(sawNothing ? { cause: "not_found" as const } : {}),
        };
      }
      if (source === last && sources.length >= 3 && !sawNothing) {
        return {
          id: source.id,
          type: source.type,
          ok: false,
          message: "Not run, because an earlier check failed.",
          cause: "earlier_check_failed",
        };
      }
      return passed(source);
    });
  }

  const [antipattern] = level.antipatterns;
  const proof = antipattern?.proof;
  const antipatterns =
    kind === "works_but_wrong" && antipattern !== undefined
      ? [
          {
            id: antipattern.id,
            title: antipattern.title,
            message: fill(antipattern.message),
            ...(proof === undefined
              ? {}
              : {
                  proof: {
                    steps: [
                      ...(proof.start === undefined
                        ? []
                        : [
                            {
                              at,
                              did: `started ${proof.start.name} from ${proof.start.image}`,
                              saw: null,
                            },
                          ]),
                      {
                        at,
                        did: `ran the drill "${proof.action}" on ${proof.target}`,
                        saw: "the mock engine runs no drill; the real one says here what it measured",
                      },
                    ],
                  },
                }),
          },
        ]
      : [];

  const earns = kind === "right" && input.firstPass;
  const checklist: ChecklistLine | null =
    earns && level.checklist !== undefined
      ? { level: level.id, line: fill(level.checklist), earnedAt: at }
      : null;
  const measured = level.impact ? MEASURED[level.impact.metric] : undefined;
  const impact: ImpactRow | null =
    earns && level.impact && measured !== undefined
      ? {
          level: level.id,
          metric: level.impact.metric,
          label: fill(level.impact.label),
          before: measured[0],
          after: measured[1],
          measuredAt: at,
        }
      : null;

  return {
    level: level.id,
    verdict: kind,
    attempt: input.attempt,
    at,
    checks,
    antipatterns,
    earned: { checklist, impact },
    yardEvents,
    idealUnlocked: input.idealUnlocked,
  };
}
