/**
 * One example of each of the small shapes: health, a start, a reset plan and the errors a page
 * must have words for. Written by hand for the example levels of `levels/_examples`.
 */
import { apiError, type ApiError } from "../errors.js";
import type { Health } from "../health.js";
import type { ResetPlan } from "../reset.js";
import type { StartResult } from "../start.js";

export const HEALTH_OK: Health = {
  ok: true,
  version: "0.1.0",
  levels: 3,
  yard: { reachable: true, version: "29.10.1" },
};

/** The engine answers, the yard does not: "The yard is not running. Run ./start ...". */
export const HEALTH_YARD_DOWN: Health = {
  ok: true,
  version: "0.1.0",
  levels: 3,
  yard: { reachable: false, version: null },
};

/** The terminal example, started for the first time: an image pulled, the setup run. */
export const START_RESULT_TERMINAL: StartResult = {
  level: "ch6-02-container-gaya-bookings-nahi",
  images: { pulled: ["alpine:3.24"], present: [] },
  steps: [
    { action: "plant", summary: "planted a booking id" },
    { action: "plant", summary: "planted a booking id" },
    { action: "plant", summary: "planted a booking id" },
    { action: "volume_create", summary: "created the volume sp-bookings" },
    { action: "run", summary: "started sp-search-api-old from alpine:3.24" },
    { action: "wait", summary: "waited for sp-search-api-old to log: bookings written" },
  ],
  files: { written: [], kept: [] },
};

/**
 * The file example, started by a learner who already had a Dockerfile from an earlier chapter:
 * the service is copied in beside it, and their Dockerfile is left alone.
 */
export const START_RESULT_FILE: StartResult = {
  level: "ch4-01-ek-line-badli-poora-install",
  images: { pulled: [], present: ["node:24-alpine"] },
  steps: [
    { action: "copy_to_workspace", summary: "copied services/search-api to workspace/search-api" },
  ],
  files: {
    written: [
      "workspace/search-api/README.md",
      "workspace/search-api/package-lock.json",
      "workspace/search-api/package.json",
      "workspace/search-api/src/app.js",
      "workspace/search-api/src/cache.js",
      "workspace/search-api/src/clients.js",
      "workspace/search-api/src/config.js",
      "workspace/search-api/src/logic.js",
      "workspace/search-api/src/server.js",
      "workspace/search-api/src/store-memory.js",
      "workspace/search-api/src/store-postgres.js",
      "workspace/search-api/src/timetable.js",
      "workspace/search-api/test/config.test.js",
      "workspace/search-api/test/logic.test.js",
    ],
    kept: ["workspace/search-api/Dockerfile"],
  },
};

/** What a reset of the terminal example would remove. Nothing has been touched yet. */
export const RESET_PLAN: ResetPlan = {
  level: "ch6-02-container-gaya-bookings-nahi",
  done: false,
  remove: [
    { kind: "container", name: "sp-search-api" },
    { kind: "container", name: "sp-search-api-old" },
    { kind: "volume", name: "sp-bookings" },
  ],
  restore: [],
};

/** The same reset for the file example, carried out: the learner's Dockerfile was kept aside. */
export const RESET_DONE: ResetPlan = {
  level: "ch4-01-ek-line-badli-poora-install",
  done: true,
  remove: [{ kind: "image", name: "sp/search-api:2" }],
  restore: [
    {
      path: "workspace/search-api/src/server.js",
      keptAs: "workspace/search-api/src/server.js.before-ch4-01-ek-line-badli-poora-install",
    },
  ],
};

export const API_ERROR_FIXTURES: readonly ApiError[] = [
  apiError("not_found", "There is no level with the id ch9-99-yahan-kuch-nahi."),
  apiError("level_locked", "This level opens when the one before it is passed."),
  apiError("yard_unreachable", "The yard did not answer. Nothing was marked wrong."),
  apiError(
    "refused_by_guard",
    "Refused to remove the container someone-elses: the game only removes what is named sp-*, belongs to the Compose project seatpakki, or carries the label com.dockandroll.managed=true.",
  ),
  apiError(
    "setup_failed",
    "The level could not be set up: the image alpine:3.24 could not be pulled.",
  ),
  apiError("ideal_locked", "The ideal answer opens after a Right verdict or your third attempt."),
];
