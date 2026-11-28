/**
 * The ten ways a level is judged (docs/PLAN.md section 4). Only the shape is fixed here; the
 * engine implements them in tasks P0-08 and P0-10.
 *
 * Two rules run through all of them. Every individual check carries its own `fail` sentence,
 * because feedback is written per failure and never generic. And a drill never states an
 * absolute time: it gives a ratio against a baseline measured in the same yard, because the
 * same `docker stop` takes 10 seconds on one engine and 3 on another (docs/BUILD.md, decisions
 * log, 2026-11-28).
 *
 * The same shapes are used a second time without `fail`, as detectors: an antipattern's `verify`
 * says what the bad state looks like and fires when every check holds, and the sentence shown
 * is the antipattern's own `message`.
 */
import { z } from "zod";

import {
  anyImage,
  dataPath,
  knownName,
  memorySize,
  needle,
  oneOperator,
  pathUnder,
  regexText,
  scalar,
  sentence,
  shortId,
  target,
  wholeNumber,
} from "./fields.js";
import { knownNameProblem, targetProblem } from "./names.js";
import { quizBody, quizProblems } from "./quiz.js";
import { runSpecSchema } from "./run-spec.js";

/** The instructions the Dockerfile reference lists (docs/docker-docs-digest.md, section 6). */
export const DOCKERFILE_INSTRUCTIONS = [
  "ADD",
  "ARG",
  "CMD",
  "COPY",
  "ENTRYPOINT",
  "ENV",
  "EXPOSE",
  "FROM",
  "HEALTHCHECK",
  "LABEL",
  "MAINTAINER",
  "ONBUILD",
  "RUN",
  "SHELL",
  "STOPSIGNAL",
  "USER",
  "VOLUME",
  "WORKDIR",
] as const;

/** What the engine can do to the learner's containers in a drill. */
export const DRILL_ACTIONS = [
  "restart",
  "kill",
  "recreate",
  "stop",
  "cold_start",
  "squeeze_memory",
  "disconnect",
] as const;

// ---- operators ----------------------------------------------------------------------------
// A check is a mapping with exactly one operator. The lists name the operators of each kind.

const VALUE_OPERATORS = [
  "equals",
  "not_equals",
  "one_of",
  "matches",
  "contains",
  "not_contains",
  "exists",
  "empty",
  "min",
  "max",
] as const;

const PROBE_OPERATORS = {
  http: ["reachable", "status", "body_contains", "body_not_contains", "body_matches", "body_json"],
  tcp: ["reachable"],
  exec: ["exit_code", "stdout_contains", "stdout_not_contains", "stdout_matches"],
} as const;
const ALL_PROBE_OPERATORS = [...PROBE_OPERATORS.http, ...PROBE_OPERATORS.exec];

const IMAGE_OPERATORS = [
  "max_size_mb",
  "max_layers",
  "non_root",
  "healthcheck",
  "file_present",
  "file_absent",
  "never_in_any_layer",
  "history_contains",
  "history_not_contains",
  "has_label",
] as const;

const BUILD_OPERATORS = ["builds", "cached_on_rebuild", "rebuilt_on_rebuild"] as const;

/** A file check looks at one instruction of a Dockerfile, one path of parsed data, or the text. */
const FILE_OPERATORS = {
  instruction: ["present", "form", "count", "contains", "matches"],
  path: [
    "exists",
    "equals",
    "not_equals",
    "one_of",
    "min",
    "max",
    "empty",
    "contains",
    "not_contains",
    "matches",
  ],
  text: ["exists", "contains", "not_contains", "matches", "not_matches"],
} as const;
const ALL_FILE_OPERATORS = [
  ...new Set([...FILE_OPERATORS.instruction, ...FILE_OPERATORS.path, ...FILE_OPERATORS.text]),
];

const TRAFFIC_OPERATORS = ["max_failed", "max_failed_ratio"] as const;

// ---- pieces that do not depend on `fail` --------------------------------------------------

const valueOperators = {
  equals: scalar.optional(),
  not_equals: scalar.optional(),
  one_of: z.array(scalar).min(1).optional(),
  /** A regular expression the value, as text, must match. */
  matches: regexText.optional(),
  /** The text holds this, the list has this item, or the list has an item with these fields. */
  contains: needle.optional(),
  not_contains: needle.optional(),
  /** Without `path`: the object itself is there, or is gone. */
  exists: z.boolean().optional(),
  /** Nothing there: missing, null, "", [] or {}. */
  empty: z.boolean().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
};

const absolutePath = z.string().regex(/^\/\S*$/, "must be an absolute path inside the image");

const pathInContext = z
  .string()
  .refine(
    (value) => value !== "" && !value.startsWith("/") && !value.split("/").includes(".."),
    'must be a path inside the build context: not absolute, and no ".."',
  );

/** Where a call starts: the learner's laptop, the other laptop on the WiFi, or inside. */
const probeFrom = z.string().superRefine((value, ctx) => {
  if (value === "host" || value === "neighbour") return;
  if (targetProblem(value, ["container", "network"]) !== null) {
    ctx.addIssue({
      code: "custom",
      message: `"${value}" must be host, neighbour, network/<name> or container/<name>`,
    });
  }
});

const httpRequest = z.strictObject({
  /** From `host`, write the port as a template: `http://localhost:{{port.8080}}/health`. */
  url: z.string().regex(/^https?:\/\/\S+$/, "must be an http:// or https:// URL"),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]).default("GET"),
  headers: z.record(z.string(), z.string()).optional(),
  body: z.string().optional(),
});

const drillAction = {
  action: z.enum(DRILL_ACTIONS),
  /** `container/<name>`, or `compose/<project>` for a cold start of the whole stack. */
  target: target(["container", "compose"]),
  /** For `kill`; the engine sends SIGKILL when this is left out. */
  signal: z
    .string()
    .regex(/^SIG[A-Z0-9]+$/, "must be a signal name like SIGKILL")
    .optional(),
  /** For `squeeze_memory`: the new, smaller limit. */
  memory: memorySize.optional(),
  /** For `disconnect`: the network the container is cut from. */
  network: knownName.optional(),
  /** For `cold_start`: how many times the stack is brought up from nothing (3 if left out). */
  runs: wholeNumber(1, 5).optional(),
};

interface DrillActionLike {
  readonly action: (typeof DRILL_ACTIONS)[number];
  readonly target: string;
  readonly signal?: string | undefined;
  readonly memory?: string | undefined;
  readonly network?: string | undefined;
  readonly runs?: number | undefined;
}

function drillActionProblem(value: DrillActionLike): string | null {
  const stack = value.target.startsWith("compose/");
  if (value.action === "cold_start" && !stack) {
    return '"cold_start" brings up a whole stack, so its target is compose/<project>';
  }
  if (value.action !== "cold_start" && stack) {
    return `"${value.action}" acts on one container, so its target is container/<name>`;
  }
  if ((value.memory !== undefined) !== (value.action === "squeeze_memory")) {
    return '"memory" belongs to squeeze_memory, and squeeze_memory needs it';
  }
  if ((value.network !== undefined) !== (value.action === "disconnect")) {
    return '"network" belongs to disconnect, and disconnect needs it';
  }
  if (value.signal !== undefined && value.action !== "kill") return '"signal" belongs to kill';
  if (value.runs !== undefined && value.action !== "cold_start") {
    return '"runs" belongs to cold_start';
  }
  return null;
}

// ---- the ten types ------------------------------------------------------------------------

function verifierSchemas(judging: boolean) {
  // A detector has no `fail` key at all, so writing one there is an unknown-key error. The cast
  // lets one definition serve both; the detector's type is corrected by WithoutFail below.
  const fail = (judging ? { fail: sentence } : {}) as { fail: typeof sentence };

  const check = <Shape extends z.ZodRawShape>(shape: Shape, operators: readonly string[]) =>
    z.strictObject({ ...shape, ...fail }).superRefine((value, ctx) => {
      const message = oneOperator(value, operators);
      if (message !== null) ctx.addIssue({ code: "custom", message });
    });

  /** Inspects a container, image, network or volume and asserts on fields. */
  const state = z.strictObject({
    type: z.literal("state"),
    target: target(["container", "image", "network", "volume"]),
    checks: z
      .array(
        check({ path: dataPath.optional(), ...valueOperators }, VALUE_OPERATORS).superRefine(
          (value, ctx) => {
            if (value.path === undefined && value.exists === undefined) {
              ctx.addIssue({
                code: "custom",
                message: 'missing "path": only "exists" can test the object itself',
              });
            }
          },
        ),
      )
      .min(1),
  });

  /** Checks a value the learner could only get by doing the thing. */
  const flag = z
    .strictObject({
      type: z.literal("flag"),
      /** The learner's answer is sent to the engine under this id. */
      id: shortId,
      /** The label of the answer box. */
      prompt: sentence,
      /** The right answer: usually a planted value, `{{plant.<key>}}`. */
      answer: sentence.optional(),
      /** Or a value the engine reads from the yard when it checks: an exit code, a digest. */
      answer_from: z
        .strictObject({
          target: target(["container", "image", "network", "volume"]),
          path: dataPath,
        })
        .optional(),
      /** `exact` still trims spaces at both ends. `number` compares 7 and 07 as equal. */
      match: z.enum(["exact", "ignore_case", "number"]).default("exact"),
      ...fail,
    })
    .superRefine((value, ctx) => {
      if ((value.answer === undefined) === (value.answer_from === undefined)) {
        ctx.addIssue({
          code: "custom",
          message: 'needs exactly one of "answer" and "answer_from"',
        });
      }
    });

  /** Calls the service: over HTTP, on a TCP port, or by running a command inside a container. */
  const probe = z
    .strictObject({
      type: z.literal("probe"),
      from: probeFrom,
      http: httpRequest.optional(),
      /** `host:port`, for example `yard:5432` from the neighbour or `sp-db:5432` in a network. */
      tcp: z
        .string()
        .regex(/^[^\s:/]+:(?:\d{1,5}|\{\{port\.\d+\}\})$/, "must be host:port, like sp-db:5432")
        .optional(),
      /** Runs inside the container that `from` names. */
      exec: z.strictObject({ cmd: z.array(z.string()).min(1) }).optional(),
      timeout_ms: wholeNumber(100, 30_000).default(3000),
      /** Keep trying this long before judging, for a service that has only just started. */
      retry_for_seconds: wholeNumber(0, 120).default(0),
      checks: z
        .array(
          z.strictObject({
            /** Something answered at all; `false` asserts that nothing did. */
            reachable: z.boolean().optional(),
            status: wholeNumber(100, 599).optional(),
            body_contains: sentence.optional(),
            body_not_contains: sentence.optional(),
            body_matches: regexText.optional(),
            /** The body is JSON and this path in it has this value. */
            body_json: z.strictObject({ path: dataPath, equals: scalar }).optional(),
            exit_code: wholeNumber(0, 255).optional(),
            stdout_contains: sentence.optional(),
            stdout_not_contains: sentence.optional(),
            stdout_matches: regexText.optional(),
            ...fail,
          }),
        )
        .min(1),
    })
    .superRefine((value, ctx) => {
      const calls = (["http", "tcp", "exec"] as const).filter((key) => value[key] !== undefined);
      const call = calls[0];
      if (calls.length !== 1 || call === undefined) {
        ctx.addIssue({ code: "custom", message: "makes exactly one call: http, tcp or exec" });
        return;
      }
      if (call === "exec" && !value.from.startsWith("container/")) {
        ctx.addIssue({
          code: "custom",
          message: 'with "exec" the command runs inside a container, so write container/<name>',
          path: ["from"],
        });
      }
      const article = call === "tcp" ? "a tcp" : `an ${call}`;
      value.checks.forEach((item, index) => {
        const message = oneOperator(item, ALL_PROBE_OPERATORS, PROBE_OPERATORS[call], article);
        if (message !== null) ctx.addIssue({ code: "custom", message, path: ["checks", index] });
      });
    });

  /** Waits for something on the yard's event stream, or asserts that it never came. */
  const event = z
    .strictObject({
      type: z.literal("event"),
      kind: z.enum(["container", "image", "network", "volume"]).default("container"),
      /** As `docker events` prints it: `die`, `start`, `oom`, `health_status: healthy`. */
      action: sentence,
      /** The object's name; any object of that kind when left out. */
      name: sentence.optional(),
      /** Attributes the event must carry, for example `{ exitCode: "137" }`. */
      attrs: z.record(z.string(), z.string()).optional(),
      expect: z.enum(["seen", "not_seen"]).default("seen"),
      /** How far back to look: since the level started, or only since this check began. */
      since: z.enum(["level_start", "check_start"]).default("level_start"),
      /** How long to keep waiting for it. 0 looks at what has already happened. */
      within_seconds: wholeNumber(0, 120).default(0),
      ...fail,
    })
    .superRefine((value, ctx) => {
      if (value.name === undefined || value.kind === "image") return;
      const message = knownNameProblem(value.name);
      if (message !== null) ctx.addIssue({ code: "custom", message, path: ["name"] });
    });

  /** Acts on the learner's containers the way production would, then looks at what happened. */
  const drill = z
    .strictObject({
      type: z.literal("drill"),
      /** A container the engine starts for this drill alone and removes afterwards. */
      start: runSpecSchema.optional(),
      ...drillAction,
      /** For `stop`: how long it took, as a ratio of a baseline measured in the same yard. */
      timing: z
        .strictObject({
          /** `grace_period`: how long this yard's `docker stop` waits before it kills. */
          baseline: z.enum(["grace_period"]),
          max_ratio: z.number().positive().optional(),
          min_ratio: z.number().positive().optional(),
          ...fail,
        })
        .superRefine((value, ctx) => {
          if (value.max_ratio === undefined && value.min_ratio === undefined) {
            ctx.addIssue({ code: "custom", message: 'needs "max_ratio" or "min_ratio"' });
          }
        })
        .optional(),
      /** Ordinary checks run after the action: the bookings are still there, the port answers. */
      then: z
        .array(z.discriminatedUnion("type", [state, probe, event]))
        .min(1)
        .optional(),
    })
    .superRefine((value, ctx) => {
      const message =
        drillActionProblem(value) ??
        (value.timing !== undefined && value.action !== "stop"
          ? '"timing" goes with the stop action, the only one the engine times'
          : null) ??
        (value.timing === undefined && value.then === undefined
          ? 'checks nothing: add "timing" or "then"'
          : null);
      if (message !== null) ctx.addIssue({ code: "custom", message });
      if (value.start !== undefined && !value.start.name.startsWith("dnr-")) {
        ctx.addIssue({
          code: "custom",
          message: "a container the engine starts for a drill is game-owned: name it dnr-*",
          path: ["start", "name"],
        });
      }
    });

  /** Reads an image without running it. */
  const image = z.strictObject({
    type: z.literal("image"),
    image: anyImage,
    checks: z
      .array(
        check(
          {
            max_size_mb: z.number().positive().optional(),
            max_layers: wholeNumber(1, 500).optional(),
            /** The image's user is set and is neither root nor 0. */
            non_root: z.boolean().optional(),
            healthcheck: z.boolean().optional(),
            /** In the final filesystem. */
            file_present: absolutePath.optional(),
            file_absent: absolutePath.optional(),
            /** A file name or path that no layer may hold, even one a later layer deletes. */
            never_in_any_layer: sentence.optional(),
            history_contains: sentence.optional(),
            history_not_contains: sentence.optional(),
            has_label: sentence.optional(),
          },
          IMAGE_OPERATORS,
        ),
      )
      .min(1),
  });

  /** Builds the learner's Dockerfile; with `touch`, changes that file and builds again. */
  const build = z
    .strictObject({
      type: z.literal("build"),
      context: pathUnder("workspace"),
      dockerfile: pathInContext.default("Dockerfile"),
      /** A source file inside the context that the engine changes by one line between builds. */
      touch: pathInContext.optional(),
      checks: z
        .array(
          check(
            {
              builds: z.boolean().optional(),
              /** The step whose instruction holds this text was reused on the second build. */
              cached_on_rebuild: sentence.optional(),
              /** The step whose instruction holds this text ran again on the second build. */
              rebuilt_on_rebuild: sentence.optional(),
            },
            BUILD_OPERATORS,
          ),
        )
        .min(1),
    })
    .superRefine((value, ctx) => {
      if (value.touch !== undefined) return;
      value.checks.forEach((item, index) => {
        if (item.cached_on_rebuild !== undefined || item.rebuilt_on_rebuild !== undefined) {
          ctx.addIssue({
            code: "custom",
            message: 'a rebuild check needs "touch" on the build: the file to change in between',
            path: ["checks", index],
          });
        }
      });
    });

  /** Parses what the learner wrote. */
  const file = z
    .strictObject({
      type: z.literal("file"),
      path: pathUnder("workspace"),
      /** `compose` is the file after `docker compose config`; `yaml` is the file as written. */
      as: z.enum(["dockerfile", "compose", "yaml", "json", "text"]).default("text"),
      checks: z
        .array(
          z
            .strictObject({
              /** A Dockerfile instruction to look at. `form` reads the last one of that name. */
              instruction: z.enum(DOCKERFILE_INSTRUCTIONS).optional(),
              /** Which stages of a multi-stage Dockerfile count; `any` when left out. */
              stage: z.enum(["final", "any"]).optional(),
              /** A path into the parsed file, for `compose`, `yaml` and `json`. */
              path: dataPath.optional(),
              present: z.boolean().optional(),
              form: z.enum(["exec", "shell"]).optional(),
              count: wholeNumber(0, 100).optional(),
              ...valueOperators,
              not_matches: regexText.optional(),
              ...fail,
            })
            .superRefine((value, ctx) => {
              const kind =
                value.instruction !== undefined
                  ? "instruction"
                  : value.path !== undefined
                    ? "path"
                    : "text";
              const article = kind === "instruction" ? "an instruction" : `a ${kind}`;
              const message =
                oneOperator(value, ALL_FILE_OPERATORS, FILE_OPERATORS[kind], article) ??
                (value.stage !== undefined && kind !== "instruction"
                  ? '"stage" goes with "instruction"'
                  : null);
              if (message !== null) ctx.addIssue({ code: "custom", message });
            }),
        )
        .min(1),
    })
    .superRefine((value, ctx) => {
      value.checks.forEach((item, index) => {
        const message =
          item.instruction !== undefined && value.as !== "dockerfile"
            ? 'an "instruction" check needs as: dockerfile on the file'
            : item.path !== undefined && !["compose", "yaml", "json"].includes(value.as)
              ? 'a "path" check needs as: compose, yaml or json on the file'
              : null;
        if (message !== null) ctx.addIssue({ code: "custom", message, path: ["checks", index] });
      });
    });

  /** Runs a small, capped load while the engine does something, and counts failures. */
  const traffic = z.strictObject({
    type: z.literal("traffic"),
    from: probeFrom,
    http: httpRequest,
    rate_per_second: wholeNumber(1, 50),
    /** How long the load runs. It is a length, not a judged time. */
    seconds: wholeNumber(1, 60),
    /** What the engine does to the system while the load runs. */
    during: z.strictObject(drillAction).superRefine((value, ctx) => {
      const message = drillActionProblem(value);
      if (message !== null) ctx.addIssue({ code: "custom", message });
    }),
    checks: z
      .array(
        check(
          {
            max_failed: wholeNumber(0, 3000).optional(),
            max_failed_ratio: z.number().min(0).max(1).optional(),
          },
          TRAFFIC_OPERATORS,
        ),
      )
      .min(1),
  });

  /** Grades a choice. A quiz option carries its own verdict, so it has no separate `fail`. */
  const quiz = z.strictObject({ type: z.literal("quiz"), ...quizBody }).superRefine(quizProblems);

  return { state, flag, probe, drill, image, build, file, event, traffic, quiz };
}

const judging = verifierSchemas(true);
const detecting = verifierSchemas(false);

export const verifierSchema = z.discriminatedUnion("type", [
  judging.state,
  judging.flag,
  judging.probe,
  judging.drill,
  judging.image,
  judging.build,
  judging.file,
  judging.event,
  judging.traffic,
  judging.quiz,
]);

export type Verifier = z.output<typeof verifierSchema>;
export type VerifierType = Verifier["type"];
export type StateVerifier = Extract<Verifier, { type: "state" }>;
export type FlagVerifier = Extract<Verifier, { type: "flag" }>;
export type ProbeVerifier = Extract<Verifier, { type: "probe" }>;
export type DrillVerifier = Extract<Verifier, { type: "drill" }>;
export type ImageVerifier = Extract<Verifier, { type: "image" }>;
export type BuildVerifier = Extract<Verifier, { type: "build" }>;
export type FileVerifier = Extract<Verifier, { type: "file" }>;
export type EventVerifier = Extract<Verifier, { type: "event" }>;
export type TrafficVerifier = Extract<Verifier, { type: "traffic" }>;
export type QuizVerifier = Extract<Verifier, { type: "quiz" }>;

export const VERIFIER_TYPES: readonly VerifierType[] = [
  "state",
  "flag",
  "probe",
  "drill",
  "image",
  "build",
  "file",
  "event",
  "traffic",
  "quiz",
];

/** The same value with every `fail` key removed, at any depth. */
type WithoutFail<T> = T extends readonly (infer Item)[]
  ? WithoutFail<Item>[]
  : T extends object
    ? { [Key in keyof T as Key extends "fail" ? never : Key]: WithoutFail<T[Key]> }
    : T;

/** What may detect an antipattern: the checks that only look, and are cheap to run. */
export type Detector = WithoutFail<
  StateVerifier | ProbeVerifier | ImageVerifier | BuildVerifier | FileVerifier | EventVerifier
>;
export const DETECTOR_TYPES = ["state", "probe", "image", "build", "file", "event"] as const;

export const detectorSchema = z.discriminatedUnion("type", [
  detecting.state,
  detecting.probe,
  detecting.image,
  detecting.build,
  detecting.file,
  detecting.event,
]) as unknown as z.ZodType<Detector>;

/** The drill that proves an antipattern's harm in front of the learner. */
export type Proof = WithoutFail<DrillVerifier>;
export const proofSchema = detecting.drill as unknown as z.ZodType<Proof>;
