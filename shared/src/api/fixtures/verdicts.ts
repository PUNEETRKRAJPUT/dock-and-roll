/**
 * One verdict of each kind, for the example levels of `levels/_examples`.
 *
 * Written by hand. Every sentence that a level file owns (a check's `fail`, an antipattern's
 * title and message, the checklist line, the impact label) is copied from that file, and a test
 * holds the copies to the files. What the engine will write itself (the line of a check that
 * passed, `expected` and `saw`, the proof steps) is not built yet: the wording here is a guess
 * at it, and the numbers are made up.
 */
import type { Verdict } from "../verdict.js";
import { FIXTURE_T0, stamp } from "./build.js";

const at = (ms: number) => stamp(FIXTURE_T0, ms);

const TERMINAL_LEVEL = "ch6-02-container-gaya-bookings-nahi";
const FILE_LEVEL = "ch4-01-ek-line-badli-poora-install";

/**
 * Wrong. The terminal example: the old container is gone and the id is right, but the new
 * container was started without the volume. The check after the failed one was not run.
 */
export const VERDICT_WRONG: Verdict = {
  level: TERMINAL_LEVEL,
  verdict: "wrong",
  attempt: 1,
  at: at(0),
  checks: [
    {
      id: "0",
      type: "flag",
      ok: true,
      title: "Booking id on the last line of bookings.txt",
      message: "That is the last booking in the volume.",
      seconds: 0,
    },
    {
      id: "1.0",
      type: "state",
      ok: true,
      title: "sp-search-api-old is removed",
      message: "sp-search-api-old is gone.",
      seconds: 0.1,
      expected: "container/sp-search-api-old does not exist",
      saw: "no such container",
    },
    {
      id: "2.0",
      type: "state",
      ok: true,
      title: "The volume sp-bookings is still there",
      message: "The volume sp-bookings is still there.",
      seconds: 0.1,
      expected: "volume/sp-bookings exists",
      saw: "volume sp-bookings, driver local",
    },
    {
      id: "3.0",
      type: "state",
      ok: true,
      title: "sp-search-api exists",
      message: "There is a container named sp-search-api.",
      seconds: 0.1,
      expected: "container/sp-search-api exists",
      saw: "container sp-search-api",
    },
    {
      id: "3.1",
      type: "state",
      ok: true,
      title: "sp-search-api is running",
      message: "sp-search-api is running.",
      seconds: 0,
      expected: "State.Running equals true",
      saw: "true",
    },
    {
      id: "3.2",
      type: "state",
      ok: false,
      title: "sp-bookings is attached to sp-search-api",
      message:
        "sp-search-api does not have the volume sp-bookings attached. A container has a volume only if its own docker run names it with -v.",
      seconds: 0,
      expected: "Mounts has an item with Name: sp-bookings",
      saw: "Mounts is empty",
    },
    {
      id: "3.3",
      type: "state",
      ok: false,
      title: "sp-bookings is attached at /data",
      message: "Not run, because an earlier check failed.",
      cause: "earlier_check_failed",
    },
  ],
  antipatterns: [],
  earned: { checklist: null, impact: null },
  yardEvents: 9,
  idealUnlocked: false,
};

/**
 * Works, but wrong. The file example: every check passes, but ENTRYPOINT is in shell form, and
 * the level's proof (a timed stop) shows what that costs.
 */
export const VERDICT_WORKS_BUT_WRONG: Verdict = {
  level: FILE_LEVEL,
  verdict: "works_but_wrong",
  attempt: 2,
  at: at(0),
  checks: [
    {
      id: "0.0",
      type: "file",
      ok: true,
      title: "The Dockerfile exists",
      message: "workspace/search-api/Dockerfile is there.",
      seconds: 0,
    },
    {
      id: "0.1",
      type: "file",
      ok: true,
      title: "It starts from node:24-alpine",
      message: "FROM names node:24-alpine.",
      seconds: 0,
      expected: "FROM matches ^node:24-alpine",
      saw: "FROM node:24-alpine",
    },
    {
      id: "0.2",
      type: "file",
      ok: true,
      title: "Dependencies are installed with npm ci",
      message: "A RUN line calls npm ci.",
      seconds: 0,
      expected: "a RUN instruction contains npm ci",
      saw: "RUN npm ci",
    },
    {
      id: "1.0",
      type: "build",
      ok: true,
      title: "The image builds",
      message: "The build succeeded.",
      seconds: 41.7,
    },
    {
      id: "1.1",
      type: "build",
      ok: true,
      title: "npm ci is reused when only the source changes",
      message: "After a change to src/server.js the second build reused the npm ci step.",
      seconds: 3.4,
      expected: "the step with npm ci is CACHED on the second build",
      saw: "CACHED",
    },
    {
      id: "2.0",
      type: "image",
      ok: true,
      title: "The dependencies are in the image",
      message: "sp/search-api:2 has /app/node_modules/fastify/package.json.",
      seconds: 0.6,
    },
    {
      id: "2.1",
      type: "image",
      ok: true,
      title: "The source is in the image",
      message: "sp/search-api:2 has /app/src/server.js.",
      seconds: 0.2,
    },
  ],
  antipatterns: [
    {
      id: "shell_form_entrypoint",
      title: "ENTRYPOINT in shell form",
      message:
        'The build is fast now and the service answers. But ENTRYPOINT is written in shell form, so it runs under /bin/sh -c, and that shell does not pass signals on. docker stop sends SIGTERM, the app never gets it, and when the grace period is over Docker kills the container. Watch the stop below, then write the start command as a JSON array: ["node", "src/server.js"].',
      proof: {
        steps: [
          {
            at: at(1200),
            did: "measured how long docker stop waits in this yard before it kills",
            saw: "10.2 s",
          },
          { at: at(11_900), did: "started dnr-proof-stop from sp/search-api:2", saw: null },
          {
            at: at(13_100),
            did: "ran docker stop on dnr-proof-stop and timed it",
            saw: "10.1 s, 99% of the grace period",
          },
          { at: at(23_300), did: "read how the container ended", saw: "exit code 137" },
          { at: at(23_500), did: "removed dnr-proof-stop", saw: null },
        ],
      },
    },
  ],
  earned: { checklist: null, impact: null },
  yardEvents: 31,
  idealUnlocked: false,
};

/**
 * Right. The file example again, with the start command fixed: a checklist line and an impact
 * row are earned, and the ideal answer opens.
 */
export const VERDICT_RIGHT: Verdict = {
  level: FILE_LEVEL,
  verdict: "right",
  attempt: 3,
  at: at(180_000),
  checks: VERDICT_WORKS_BUT_WRONG.checks.map((check) => ({ ...check })),
  antipatterns: [],
  earned: {
    checklist: {
      level: FILE_LEVEL,
      line: "My Dockerfile installs dependencies before it copies the source, and I have timed the repeat build.",
      earnedAt: at(180_000),
    },
    impact: {
      level: FILE_LEVEL,
      metric: "build_seconds",
      label: "search-api repeat build after a one-line change",
      before: 48.6,
      after: 2.9,
      measuredAt: at(180_000),
    },
  },
  yardEvents: 44,
  idealUnlocked: true,
};

/** The three, by kind. */
export const VERDICT_FIXTURES = {
  wrong: VERDICT_WRONG,
  works_but_wrong: VERDICT_WORKS_BUT_WRONG,
  right: VERDICT_RIGHT,
} as const;
