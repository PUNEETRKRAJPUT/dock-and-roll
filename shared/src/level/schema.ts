/**
 * The format of a level file, a chapter file and the cast file, as zod schemas, and the types
 * the engine and the UI use. A schema checks one file by itself; what needs a second look (the
 * file's own name, the cast, the other files) is in rules.ts and load.ts.
 *
 * Unknown keys are errors everywhere: a misspelt key must not be silently ignored.
 */
import { z } from "zod";

import {
  learnerPort,
  pathUnder,
  pinnedImage,
  sentence,
  shortId,
  title,
  wholeNumber,
} from "./fields.js";
import { parseLevelId } from "./names.js";
import { CHANNELS, CHAPTER_IDS } from "./route.js";
import { questionSchema } from "./quiz.js";
import { setupActionSchema } from "./setup.js";
import { detectorSchema, proofSchema, verifierSchema } from "./verify.js";

export const MODES = ["terminal", "file", "oncall", "review", "decision", "interview"] as const;
export const DAEMONS = ["dev", "prod", "cluster"] as const;
export const SHOW_ME = ["yard_map", "layer_cake", "request_path", "none"] as const;
export const IMPACT_METRICS = [
  "image_mb",
  "build_seconds",
  "stop_seconds",
  "failed_requests",
  "cold_start_failures",
  "memory_mb",
] as const;

/** Hosts a level's one docs link may point at. For GitHub, only the docker organisation. */
const DOCS_HOSTS = ["docs.docker.com", "hub.docker.com", "kubernetes.io"];

const MONTHS = [
  ["January", 31],
  ["February", 29],
  ["March", 31],
  ["April", 30],
  ["May", 31],
  ["June", 30],
  ["July", 31],
  ["August", 31],
  ["September", 30],
  ["October", 31],
  ["November", 30],
  ["December", 31],
] as const;
const DAY_AND_MONTH = new RegExp(`\\b(\\d{1,2}) (${MONTHS.map(([name]) => name).join("|")})\\b`);

/** "18 November" or "night of 2 November, Chhath rush": a day and a month, never a year. */
function storyDateProblem(text: string): string | null {
  if (/\b\d{4}\b/.test(text)) return "a story date never has a year: festival dates move";
  const match = DAY_AND_MONTH.exec(text);
  const days = MONTHS.find(([name]) => name === match?.[2])?.[1];
  const day = Number(match?.[1]);
  if (days === undefined || day < 1 || day > days) {
    return 'must hold a day and a month in English, like "18 November"';
  }
  return null;
}

function docsUrlProblem(text: string): string | null {
  const allowed = "docs.docker.com, hub.docker.com, github.com/docker or kubernetes.io";
  if (!URL.canParse(text) || text.includes("{{")) return `must be a link to ${allowed}`;
  const url = new URL(text);
  const official =
    DOCS_HOSTS.includes(url.hostname) ||
    (url.hostname === "github.com" && url.pathname.startsWith("/docker/"));
  return url.protocol === "https:" && official ? null : `must be an https link to ${allowed}`;
}

const chapterId = z.enum(CHAPTER_IDS, {
  error: `must be a chapter id: ${CHAPTER_IDS.join(", ")}`,
});

const levelId = z.string().superRefine((value, ctx) => {
  if (parseLevelId(value)) return;
  ctx.addIssue({
    code: "custom",
    message: `"${value}" is not a level id; write ch<N>-<NN>-<slug> or chf-<NN>-<slug>, like ch1-05-logs-mein-sab-likha-hai`,
  });
});

// ---- the cast -----------------------------------------------------------------------------

export const castSchema = z.strictObject({
  cast: z
    .array(
      z.strictObject({
        /** What a chat message writes in `from`. */
        id: shortId,
        /** The name shown beside a message: the first name, or "Saxena ji". */
        name: sentence,
        full_name: sentence,
        role: sentence,
      }),
    )
    .min(1),
});

export type CastMember = z.output<typeof castSchema>["cast"][number];

// ---- the seven beats ----------------------------------------------------------------------

const needs = z.strictObject({
  /** Every image the level uses, pinned. The game pulls them before the level starts. */
  images: z.array(pinnedImage),
  /** What the level needs in the yard at its peak, the learner's own containers included. */
  memory_mb: wholeNumber(0, 2048),
  /** The published ports the level uses, as the level writes them: 8080 to 8099. */
  ports: z.array(learnerPort).min(1).optional(),
});

const chat = z.strictObject({
  channel: z.enum(CHANNELS),
  date: z.string().superRefine((value, ctx) => {
    const message = storyDateProblem(value);
    if (message !== null) ctx.addIssue({ code: "custom", message });
  }),
  messages: z
    .array(
      z.strictObject({
        at: z
          .string({ error: 'must be a time in quotes, like "09:31"' })
          .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'must be a 24-hour time, like "09:31"'),
        /** A cast id. The learner has no lines. */
        from: z.string(),
        text: sentence,
      }),
    )
    .min(3)
    .max(10),
});

const brainstorm = z
  .strictObject({
    prompt: sentence,
    options: z
      .array(z.strictObject({ id: shortId, label: sentence, is_reasonable: z.boolean() }))
      .min(2)
      .max(5),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.options.forEach((option, index) => {
      if (seen.has(option.id)) {
        ctx.addIssue({
          code: "custom",
          message: `duplicate option id "${option.id}"`,
          path: ["options", index, "id"],
        });
      }
      seen.add(option.id);
    });
    if (!value.options.some((option) => option.is_reasonable)) {
      ctx.addIssue({
        code: "custom",
        message: "no option is a reasonable guess: at least one needs is_reasonable: true",
        path: ["options"],
      });
    }
  });

const docs = z.strictObject({
  url: z.string().superRefine((value, ctx) => {
    const message = docsUrlProblem(value);
    if (message !== null) ctx.addIssue({ code: "custom", message });
  }),
  title: sentence,
});

const antipattern = z.strictObject({
  id: shortId,
  title,
  /** The sentence shown when this fires: what works today and what it will cost. */
  message: sentence,
  /** What the bad state looks like. It fires when every check holds. No `fail` in here. */
  verify: z.array(detectorSchema).min(1).optional(),
  /** A drill the engine runs in front of the learner to show the harm. */
  proof: proofSchema.optional(),
});

const solutionPath = pathUnder("solutions");

const solutions = z.strictObject({
  /** The reference answer. */
  right: solutionPath,
  /** At least one answer that must be judged wrong. */
  wrong: z.array(solutionPath).min(1),
  /** One answer for each antipattern id, which must be judged "works, but wrong". */
  works_but_wrong: z.record(shortId, solutionPath).default({}),
});

const interview = z.strictObject({
  /** The clock for the rebuild. */
  minutes: wholeNumber(1, 90),
  /** Minutes taken off the clock for each hint the learner opens. */
  hint_cost: wholeNumber(0, 30),
  /** The follow-up questions asked after the rebuild. */
  questions: z.array(questionSchema).min(1).max(8),
});

export const levelSchema = z.strictObject({
  id: levelId,
  chapter: chapterId,
  title,
  mode: z.enum(MODES),
  /** Which yard the level plays in. */
  daemon: z.enum(DAEMONS).default("dev"),
  needs,
  chat,
  /** Markdown: what is already built when the learner arrives. */
  exists: sentence.optional(),
  /** Required unless the mode is `interview`. */
  brainstorm: brainstorm.optional(),
  /** Markdown, English. Required unless the mode is `interview`. */
  teach: sentence.optional(),
  /** The one official page that goes with `teach`. */
  docs: docs.optional(),
  /** Markdown, English: what to do. */
  task: sentence,
  setup: z.array(setupActionSchema).default([]),
  hints: z.array(sentence).min(2).max(5),
  verify: z.array(verifierSchema).min(1),
  antipatterns: z.array(antipattern).default([]),
  show_me: z.enum(SHOW_ME).default("none"),
  /** Markdown, English: the reference answer and why. */
  ideal: sentence,
  ideal_files: z
    .array(z.strictObject({ path: pathUnder("workspace"), content: z.string() }))
    .min(1)
    .optional(),
  /** The production-checklist line this level earns, in the learner's words ("I ..."). */
  checklist: sentence.optional(),
  impact: z
    .strictObject({ metric: z.enum(IMPACT_METRICS), label: sentence })
    .nullable()
    .optional(),
  /** Required when the mode is `interview`, and only then. */
  interview: interview.optional(),
  solutions,
});

export type Level = z.output<typeof levelSchema>;
export type Mode = Level["mode"];
export type DaemonId = Level["daemon"];
export type ShowMe = Level["show_me"];
export type ImpactMetric = (typeof IMPACT_METRICS)[number];
export type ChatThread = Level["chat"];
export type ChatMessage = ChatThread["messages"][number];
export type Brainstorm = NonNullable<Level["brainstorm"]>;
export type Antipattern = Level["antipatterns"][number];
export type Solutions = Level["solutions"];
export type Interview = NonNullable<Level["interview"]>;

// ---- a chapter ----------------------------------------------------------------------------

export const chapterSchema = z.strictObject({
  id: chapterId,
  title,
  /** The station from the route map in docs/fiction.md. */
  station: sentence,
  /** One or two story lines that set the chapter up. */
  premise: sentence,
  /** The chapter's levels, in the order they are played. */
  levels: z.array(levelId).min(1),
});

export type Chapter = z.output<typeof chapterSchema>;
