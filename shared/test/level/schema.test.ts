import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { levelSchema, loadLevelsOrThrow, type Level } from "../../src/index.js";
import { findingMessage, findingsFromZod } from "../../src/level/issues.js";
import { FIXTURES } from "./helpers.js";

const set = loadLevelsOrThrow(join(FIXTURES, "valid"), { checkFiles: false });

/** A plain, changeable copy of the fixture that uses everything. */
function copy(): Level {
  return structuredClone(set.byId["ch7-01-every-verifier"]) as Level;
}

/** What the schema says about a level after one change to it. */
function messagesAfter(change: (level: Level) => void): string[] {
  const level = copy();
  change(level);
  const result = levelSchema.safeParse(level);
  return result.success ? [] : findingsFromZod(result.error, level).map(findingMessage);
}

/** The first verifier entry of a type, typed, so a test can change it. */
function entry<T extends Level["verify"][number]["type"]>(level: Level, type: T) {
  const found = level.verify.find((item) => item.type === type);
  if (!found) throw new Error(`the fixture has no ${type} verifier`);
  return found as Extract<Level["verify"][number], { type: T }> & Record<string, unknown>;
}

describe("the level schema", () => {
  test("a parsed level parses again to the same thing", () => {
    expect(levelSchema.parse(copy())).toEqual(copy());
  });

  test.each<[string, (level: Level) => void, string]>([
    [
      "a state check with no path",
      (level) => delete entry(level, "state").checks[1]?.path,
      'verify[3].checks[1]: missing "path": only "exists" can test the object itself',
    ],
    [
      "a state target of an unknown kind",
      (level) => (entry(level, "state").target = "pod/sp-web"),
      'verify[3].target: "pod/sp-web" must be container/<name> or image/<name>',
    ],
    [
      "a state target with a name the game does not use",
      (level) => (entry(level, "state").target = "container/web"),
      'verify[3].target: "web" must start with sp-, dnr- or seatpakki',
    ],
    [
      "a path written the Go template way",
      (level) => ((entry(level, "state").checks[1] as { path: string }).path = ".State.Status"),
      "drop the leading dot",
    ],
    [
      "a contains that goes deeper than the fields of one item",
      (level) =>
        (entry(level, "state").checks[1] = {
          path: "Mounts",
          contains: { Name: { deep: true } } as never,
          fail: "No.",
        }),
      "verify[3].checks[1].contains: must be a value, or a mapping of the fields an item",
    ],
    [
      "a flag with both an answer and a source",
      (level) => (entry(level, "flag").answer_from = { target: "container/sp-web", path: "Id" }),
      'verify[1]: needs exactly one of "answer" and "answer_from"',
    ],
    [
      "a probe that makes two calls",
      (level) => (entry(level, "probe").tcp = "sp-db:5432"),
      "verify[7]: makes exactly one call: http, tcp or exec",
    ],
    [
      "an http check on a command's output",
      (level) => (entry(level, "probe").checks[0] = { stdout_contains: "ok", fail: "No." }),
      'verify[7].checks[0]: "stdout_contains" does not fit an http check',
    ],
    [
      "a probe from nowhere the game knows",
      (level) => (entry(level, "probe").from = "internet"),
      'verify[7].from: "internet" must be host, neighbour, network/<name> or container/<name>',
    ],
    [
      "a probe URL that is not a URL",
      (level) => ((entry(level, "probe").http as { url: string }).url = "localhost:8080/health"),
      "verify[7].http.url: must be an http:// or https:// URL",
    ],
    [
      "timing on an action the engine does not time",
      (level) => (entry(level, "drill").action = "restart"),
      'verify[12]: "timing" goes with the stop action',
    ],
    [
      "a drill on a stack that is not a cold start",
      (level) => (entry(level, "drill").target = "compose/seatpakki"),
      'verify[12]: "stop" acts on one container',
    ],
    [
      "a drill target in someone else's Compose project",
      (level) => (entry(level, "drill").target = "compose/redis-quest"),
      'verify[12].target: "redis-quest" is not allowed',
    ],
    [
      "a ratio that is not positive",
      (level) => ((entry(level, "drill").timing as { max_ratio: number }).max_ratio = 0),
      "verify[12].timing.max_ratio",
    ],
    [
      "an image check with no operator",
      (level) => (entry(level, "image").checks[0] = { fail: "Nothing is tested." }),
      "verify[19].checks[0]: needs one of: max_size_mb",
    ],
    [
      "a rebuild check with nothing to change in between",
      (level) => delete entry(level, "build").touch,
      'verify[20].checks[1]: a rebuild check needs "touch" on the build',
    ],
    [
      "a build file outside its context",
      (level) => (entry(level, "build").dockerfile = "../Dockerfile"),
      "verify[20].dockerfile: must be a path inside the build context",
    ],
    [
      "an instruction check on a file that is not read as a Dockerfile",
      (level) => (entry(level, "file").as = "text"),
      'verify[21].checks[1]: an "instruction" check needs as: dockerfile',
    ],
    [
      "an instruction that does not exist",
      (level) => ((entry(level, "file").checks[1] as { instruction: string }).instruction = "RUNS"),
      'verify[21].checks[1].instruction: "RUNS" is not one of: ADD, ARG',
    ],
    [
      "an operator that does not fit an instruction",
      (level) =>
        (entry(level, "file").checks[1] = { instruction: "USER", equals: "node", fail: "No." }),
      'verify[21].checks[1]: "equals" does not fit an instruction check',
    ],
    [
      "an event name the game does not use",
      (level) => (entry(level, "event").name = "postgres"),
      'verify[25].name: "postgres" must start with sp-, dnr- or seatpakki',
    ],
    [
      "traffic faster than the cap",
      (level) => (entry(level, "traffic").rate_per_second = 500),
      "verify[28].rate_per_second: must be at most 50, is 500",
    ],
    [
      "traffic with no drill beside it",
      (level) => delete (entry(level, "traffic") as { during?: unknown }).during,
      'verify[28]: missing "during"',
    ],
    [
      "a quiz option that is right and wrong",
      (level) =>
        (entry(level, "quiz").options[0] = { id: "a", label: "Both.", correct: true, fail: "No." }),
      "verify[0].options[0]: has correct and fail; an option is right, wrong or works-but-wrong",
    ],
    [
      "a quiz option that says nothing",
      (level) => (entry(level, "quiz").options[1] = { id: "b", label: "Hm." }),
      "verify[0].options[1]: says nothing about the option",
    ],
    [
      "two quiz options with one id",
      (level) => ((entry(level, "quiz").options[1] as { id: string }).id = "a"),
      'verify[0].options[1].id: duplicate option id "a"',
    ],
    [
      "a mark-all quiz that does not say what was missed",
      (level) => (entry(level, "quiz").select = "many"),
      'verify[0].options[0]: missing "missed"',
    ],
    [
      "a quiz or a flag used to detect an antipattern",
      (level) => {
        const detectors = level.antipatterns[1]?.verify as unknown[];
        detectors[0] = { type: "flag", id: "x", prompt: "?", answer: "y" };
      },
      'antipatterns[1].verify[0].type: "flag" is not one of: state, probe, image, build, file, event',
    ],
    [
      "a proof that starts a container under the learner's prefix",
      (level) => ((level.antipatterns[1]?.proof?.start as { name: string }).name = "sp-proof"),
      "antipatterns[1].proof.start.name: a container the engine starts for a drill is game-owned",
    ],
    [
      "a setup item with two actions",
      (level) =>
        (level.setup[0] = { pull: "postgres:18", plant: { key: "x", kind: "hex" } } as never),
      "setup[0]: has 2 keys (pull, plant); one item is one action",
    ],
    [
      "a wait for two things",
      (level) => {
        const wait = level.setup.find((action) => "wait" in action) as { wait: { log?: string } };
        wait.wait.log = "ready";
      },
      "wait: waits for exactly one thing: health or log",
    ],
    [
      "a mount that brings a host folder from outside workspace",
      (level) => {
        const run = level.setup.find((action) => "run" in action) as { run: { mounts: unknown[] } };
        run.run.mounts[1] = {
          type: "bind",
          source: "/var/run/docker.sock",
          target: "/var/run/docker.sock",
        };
      },
      'run.mounts[1].source: "/var/run/docker.sock" must be a path under workspace/',
    ],
    [
      "a label only the engine may set",
      (level) => {
        const run = level.setup.find((action) => "run" in action) as { run: { labels: object } };
        run.run.labels = { "com.dockandroll.managed": "true" };
      },
      "com.dockandroll.* labels are set by the engine",
    ],
    [
      "an environment value that is not text",
      (level) => {
        const run = level.setup.find((action) => "run" in action) as { run: { env: object } };
        run.run.env = { PORT: 3000 };
      },
      "run.env.PORT: must be a string; put numbers and true/false in quotes",
    ],
    [
      "a published port outside the learner's range",
      (level) => {
        const run = level.setup.find((action) => "run" in action) as { run: { ports: string[] } };
        run.run.ports = ["5432:5432"];
      },
      "run.ports[0]: host port 5432 is outside 8080 to 8099",
    ],
    [
      "a remove by pattern",
      (level) => {
        const remove = level.setup.find((action) => "remove" in action) as { remove: string[] };
        remove.remove = ["container/sp-*"];
      },
      'remove[0]: "sp-*" must start with sp-, dnr- or seatpakki',
    ],
    [
      "a file mode that YAML read as a number",
      (level) => {
        const write = level.setup.find((action) => "write_file" in action) as {
          write_file: { mode: unknown };
        };
        write.write_file.mode = 644;
      },
      'write_file.mode: must be octal text in quotes, like "0755"',
    ],
    [
      "a chapter that is not on the route",
      (level) => ((level as { chapter: string }).chapter = "ch15"),
      "chapter: must be a chapter id: ch0, ch1",
    ],
    [
      "a channel that does not exist",
      (level) => ((level.chat as { channel: string }).channel = "#random"),
      'chat.channel: "#random" is not one of: #platform, #oncall',
    ],
    [
      "a story date that is not a date",
      (level) => (level.chat.date = "31 November"),
      'chat.date: must hold a day and a month in English, like "18 November"',
    ],
    [
      "a brainstorm with no reasonable guess",
      (level) => level.brainstorm?.options.forEach((option) => (option.is_reasonable = false)),
      "brainstorm.options: no option is a reasonable guess",
    ],
    [
      "an impact metric the log does not have",
      (level) => (level.impact = { metric: "requests_per_second" as never, label: "x" }),
      'impact.metric: "requests_per_second" is not one of: image_mb, build_seconds',
    ],
    [
      "more memory than the yard has",
      (level) => (level.needs.memory_mb = 4096),
      "needs.memory_mb: must be at most 2048, is 4096",
    ],
    [
      "six hints",
      (level) => (level.hints = ["a", "b", "c", "d", "e", "f"]),
      "hints: needs at most 5 items, has 6",
    ],
    ["an empty task", (level) => (level.task = "  "), "task: must not be empty"],
    [
      "text where a list belongs",
      (level) => ((level as { hints: unknown }).hints = "one hint"),
      "hints: must be a list, not text",
    ],
  ])("%s is refused", (_, change, expected) => {
    const messages = messagesAfter(change);
    expect(messages.join("\n")).toContain(expected);
  });
});
