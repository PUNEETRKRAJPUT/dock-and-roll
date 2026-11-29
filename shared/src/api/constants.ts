/**
 * The fixed word lists of the API contract. This file imports nothing, so the page can read
 * the lists without taking the schemas (and zod) into its bundle.
 *
 * Where a list is Docker's own, the comment names the place in the Engine API reference
 * (v1.57, https://docs.docker.com/reference/api/engine/version/v1.57/) it was copied from.
 */

/**
 * The Docker daemons the engine can talk to, one gateway each. `dev` is the yard every level
 * before Chapter 12 plays in; `prod` and the three nodes come with Chapters 12 and 13. A level
 * file says `daemon: dev | prod | cluster`; this is the finer list behind it.
 */
export const YARD_IDS = ["dev", "prod", "node-1", "node-2", "node-3"] as const;
export type YardId = (typeof YARD_IDS)[number];

/**
 * Where a level stands for the learner. Chapters open in order and levels open in order inside
 * a chapter, so at any time one level that is not passed is `open` or `started` and every level
 * after it is `locked`.
 */
export const LEVEL_STATUSES = ["locked", "open", "started", "passed"] as const;
export type LevelStatus = (typeof LEVEL_STATUSES)[number];

/** The three verdicts of PLAN section 4. Their names never change. */
export const VERDICT_KINDS = ["wrong", "works_but_wrong", "right"] as const;
export type VerdictKind = (typeof VERDICT_KINDS)[number];

/** The ideal answer opens after a pass, or after this many checked attempts (P0-07 spec). */
export const IDEAL_AFTER_ATTEMPTS = 3;

/**
 * Why a check did not pass, when the engine knows one of these reasons. An ordinary failure
 * has no cause. `not_found` is what the wrong-shell block of the design brief (section 7)
 * looks for: the object the check wanted does not exist in the yard.
 */
export const CHECK_CAUSES = ["not_found", "earlier_check_failed", "could_not_run"] as const;
export type CheckCause = (typeof CHECK_CAUSES)[number];

// ---- errors -------------------------------------------------------------------------------

/** Every `error.code` the engine may answer with, and the HTTP status that goes with it. */
export const API_ERROR_STATUS = {
  /** The body, the query or a path parameter does not fit its schema. */
  bad_request: 400,
  /** No such route, or no level with that id. */
  not_found: 404,
  /** The level is not open yet: an earlier one has not been passed. */
  level_locked: 403,
  /** A hint, a check or a reset was asked for before the level was started. */
  level_not_started: 409,
  /** A guess is already recorded for this level. A locked guess cannot be changed. */
  brainstorm_locked: 409,
  /** Every hint of the level is already shown. */
  no_hints_left: 409,
  /** The ideal answer was asked for before a pass or the third attempt. */
  ideal_locked: 403,
  /** The player's name is set once. */
  name_already_set: 409,
  /** This level is already being started, checked or reset. */
  busy: 409,
  /** A setup action failed. The message is the engine's reason, shown as it is. */
  setup_failed: 500,
  /** The yard did not answer. Nothing was marked wrong. */
  yard_unreachable: 503,
  /** The gateway's guard refused a destructive call. The message names the object and the rule. */
  refused_by_guard: 403,
  /** Anything the engine did not expect. */
  internal: 500,
} as const;
export type ApiErrorCode = keyof typeof API_ERROR_STATUS;
export const API_ERROR_CODES = Object.keys(API_ERROR_STATUS) as readonly ApiErrorCode[];

// ---- Docker's own word lists --------------------------------------------------------------

/** `ContainerState.Status` in the Engine API. */
export const CONTAINER_STATES = [
  "created",
  "running",
  "paused",
  "restarting",
  "removing",
  "exited",
  "dead",
] as const;
export type ContainerState = (typeof CONTAINER_STATES)[number];

/** `Health.Status` in the Engine API. `none` means the container has no health check. */
export const HEALTH_STATES = ["none", "starting", "healthy", "unhealthy"] as const;
export type HealthState = (typeof HEALTH_STATES)[number];

/** `RestartPolicy.Name` in the Engine API. Docker's empty string is sent as `no`. */
export const RESTART_POLICIES = ["no", "always", "unless-stopped", "on-failure"] as const;
export type RestartPolicyName = (typeof RESTART_POLICIES)[number];

/** `MountPoint.Type` in the Engine API. */
export const MOUNT_TYPES = ["bind", "cluster", "image", "npipe", "tmpfs", "volume"] as const;
export type MountType = (typeof MOUNT_TYPES)[number];

/** The protocol half of a `PortMap` key (`80/tcp`); `PortSummary.Type` lists the same three. */
export const PORT_PROTOCOLS = ["tcp", "udp", "sctp"] as const;
export type PortProtocol = (typeof PORT_PROTOCOLS)[number];

/**
 * Who made an object in the yard. This is the game's own word, worked out by the engine:
 * `setup` carries `com.dockandroll.managed=true` and is the learner's to use (`sp-*`); `game` is
 * the game's own (`dnr-*`), which the map hides unless asked; `docker` is what every daemon has
 * by itself (the `bridge` network); everything else is the `learner`'s.
 */
export const OBJECT_ORIGINS = ["learner", "setup", "game", "docker"] as const;
export type ObjectOrigin = (typeof OBJECT_ORIGINS)[number];

/** The four kinds of object whose events the engine passes on (`EventMessage.Type`). */
export const EVENT_KINDS = ["container", "image", "network", "volume"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/**
 * The actions the engine passes on, by kind: exactly the rows of the event table in the design
 * brief (section 6.5). Each is an action the `docker events` reference lists for that kind.
 * Docker reports more (`attach`, `resize`, `exec_create`, `top`, `load`, `prune` and others);
 * the engine drops those, and the next world snapshot still shows whatever they changed.
 */
export const EVENT_ACTIONS = {
  container: [
    "create",
    "start",
    "die",
    "oom",
    "kill",
    "stop",
    "destroy",
    "restart",
    "health_status",
    "pause",
    "unpause",
    "rename",
    "update",
    "exec_start",
    "exec_die",
  ],
  image: ["pull", "tag", "untag", "delete", "push"],
  network: ["create", "connect", "disconnect", "destroy"],
  volume: ["create", "mount", "unmount", "destroy"],
} as const;
export type EventAction<Kind extends EventKind = EventKind> = (typeof EVENT_ACTIONS)[Kind][number];

/**
 * The actions Docker writes with something after a colon: `health_status: healthy`,
 * `exec_start: sh -c "ls"`. The engine splits that off into `detail`.
 */
export const ACTIONS_WITH_DETAIL = ["health_status", "exec_start"] as const;

/** The recorded event scripts (fixtures/scripts.ts). The mock engine replays them by name. */
export const EVENT_SCRIPT_NAMES = ["first-run", "oom-restart", "compose-up"] as const;
export type EventScriptName = (typeof EVENT_SCRIPT_NAMES)[number];

/** The kinds of object a level reset may remove. */
export const RESET_KINDS = ["container", "image", "network", "volume"] as const;
export type ResetKind = (typeof RESET_KINDS)[number];
