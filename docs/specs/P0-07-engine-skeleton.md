# P0-07: engine skeleton

**Goal.** The game's one service: a container that loads the levels, keeps the learner's progress,
talks to the yard through a single guarded module, streams what the yard is doing to the browser,
and serves the built UI. After this task a level can be started, its setup runs in the yard, and the
page can watch; judging the learner's work comes in P0-08 and P0-10.

**Runs Docker: yes** (one agent at a time; you are told when it is your turn).
Depends on: P0-01 (workspace), P0-02 (the yard and its scripts), P0-06 (level schema and examples).
Read first: `CLAUDE.md`; `docs/PLAN.md` sections 2, 3 and 4; the handoffs of P0-02 and P0-06;
`docs/specs/P0-02-the-yard.md` (the variable names are yours to use, not to change).

## Files you own
`engine/src/**`, `engine/test/**`, `engine/package.json`, `docker/engine.Dockerfile`,
`scripts/check/P0-07.sh`, `docs/handoffs/P0-07.md`.
You may make these edits to files of P0-02, and must list each in your handoff:
`docker/compose.game.yaml` (add the `engine` service and nothing else), `start` (pass the host's
uid and gid, wait for the engine's health, print the game URL), `scripts/check/lib/yard.sh` (let a
check ask for the engine too). Nothing else. `ui/` belongs to another task: you only serve `ui/dist`.

## The one door: `dockerGateway`
The only module in the engine that imports `dockerode` or runs a `docker` binary. Everything else
asks it. One gateway per daemon id (`dev` now; `prod` and `node-1..3` later use the same code with
another address), reached over TLS with the client certificates the yard generated.

| Call | Notes |
|---|---|
| `info()` | reachable, server version, memory, counts |
| `world()` | a snapshot: containers (state, health, exit code, restarts, image, ports, mounts, networks, limits, labels), images (tags, digest, size, layer ids), networks (driver, members), volumes (users) |
| `inspect(kind, name)` | the raw document |
| `events(since?)` | an async stream of normalised events `{ time, kind, action, id, name, attrs }` that reconnects by itself |
| `pull(image, onProgress)`, `run(spec)`, `exec(name, cmd)`, `networkCreate`, `volumeCreate` | everything the engine creates gets `com.dockandroll.managed=true` and `com.dockandroll.level=<id>` |
| `stop`, `kill`, `restart`, `remove(kind, name)` | **guarded**, below |
| `compose(args, cwd)` | runs the Compose CLI against the daemon; refuses a project that is not `seatpakki` or `dnr-*` |

**The guard.** A destructive call (stop, kill, restart, remove, and any Compose `down`, `rm`, `kill`,
`stop`, `restart`) is refused, with an error that names the object and the rule, unless the object
is named `sp-*`, or belongs to Compose project `seatpakki`, or carries
`com.dockandroll.managed=true`. There is no bypass flag and no prune anywhere in the engine. The
guard is one pure function with its own table-driven test.

## Progress
`save/progress.json`, the source of truth. Versioned schema: player `{ id, name }`; per level:
status, attempts, hints used, the brainstorm choice and sentence, planted values, verdict history
with times; the checklist lines earned; the impact log rows. Written atomically (temporary file,
then rename). A file that does not parse is copied aside and the engine refuses to start with a
sentence saying where the copy is; it never overwrites a save it cannot read.

## HTTP and WebSocket
Every response body and WebSocket message is one of the schemas in `shared/src/api` (task P0-07a),
and the paths come from its route table. Your check validates each response against them; if a
schema is wrong, change it there and say so in the handoff, never answer with another shape.

JSON over HTTP on `DNR_GAME_PORT`, bound inside the container to `0.0.0.0` (the Compose file
publishes it on `127.0.0.1` only).

| Route | Does |
|---|---|
| `GET /health` | `{ ok, version, levels, yard: { reachable, version } }`; used by the container health check |
| `GET /api/state` | player, progress, chapter map with level statuses |
| `POST /api/player` | set the name, or change it later; the id never changes |
| `GET /api/levels/:id` | the level with templates rendered; never the `verify` internals, the solutions, or `ideal` before it is unlocked |
| `POST /api/levels/:id/start` | pulls what `needs.images` lists (progress over the WebSocket), runs `setup`, stores planted values |
| `POST /api/levels/:id/brainstorm`, `/hint` | record the guess; reveal the next hint |
| `POST /api/levels/:id/verify` | runs the level's verifiers through a `Verifier` registry and returns a verdict (`wrong`, `works_but_wrong`, `right`) with one message per check. This task ships the registry, the verdict logic and the `quiz` verifier only; an unregistered type answers "not implemented yet" as a failed check |
| `POST /api/levels/:id/reset` | without `confirm`, lists what it would remove; with it, removes exactly that, through the guard |
| `GET /api/levels/:id/ideal` | after a pass or three attempts |
| `GET /api/world?daemon=dev` | the snapshot |
| `GET /ws` | pushes `{ type: "docker", daemon, event }`, a debounced `{ type: "world", snapshot }`, `{ type: "pull", image, percent }`, `{ type: "progress" }`; accepts `since` on connect |

Setup actions to implement (schema in P0-06): `pull`, `run`, `network_create`, `volume_create`,
`exec`, `write_file`, `copy_to_workspace`, `compose_up`, `remove`, `wait`, `plant`. Setup is
idempotent: starting a level twice leaves one of everything.

**A learner's file is never overwritten.** `write_file` and `copy_to_workspace` write only where
nothing exists, or where the file is byte-identical to what the game wrote before (the engine
keeps a hash of each file it wrote in the progress file). Otherwise they leave the file alone and
the start response lists it as "kept: yours". A level reset with `confirm` may restore the
original, after moving the learner's version to `<file>.before-<level id>`. Paths are resolved and
refused if they leave `workspace/`.

Static files: `ui/dist` at `/` with a fallback to `index.html`; if it was not built, one plain page
that says so.

## The container
`docker/engine.Dockerfile`, multi-stage: build with pnpm on `node:24-slim`; the runtime stage is
`node:24-slim` plus the `docker` CLI, Compose and Buildx binaries copied from the same pinned
`docker:<version>-cli` family the yard uses. In `compose.game.yaml`: `mem_limit: 256m`, `init: true`,
a health check on `/health`, the certificates volume read-only, `./save` and `./levels` mounted,
`workspace/` mounted at the same absolute path as on the host, on network `<project>-lan`, no host
socket. It runs as the host user's uid and gid so files it writes in `workspace/` and `save/` are
the learner's. It logs one JSON object per line to stdout and exits 0 on SIGTERM after closing its
streams: the engine practises what the game teaches.

## Acceptance (`scripts/check/P0-07.sh`, exit 0, one line per item)
Unit tests first (no Docker): the guard's table, the progress store (atomic write, refuses a broken
file), template rendering of a level response. Then, in a throwaway yard with the engine beside it
on test ports:
1. `/health` reports the yard reachable with its version.
2. Starting an example level from `levels/_examples` runs its setup: the `sp-*` container exists in
   the yard with both labels; starting it again does not duplicate it.
3. A WebSocket client receives a `start` event within 3 seconds of `docker run` through the context.
4. `/api/world` lists that container with its state.
5. A container named `someone-elses` created in the yard survives a level reset, and a direct
   remove of it through the gateway is refused with the rule in the message.
6. `save/progress.json` reflects the started level and survives an engine restart.
7. `docker stop` of the engine exits 0, and its last log line says it shut down cleanly.
8. No container, network, volume or context of the test project is left; the `redis-quest-*`
   containers are as before.
Then `pnpm typecheck`, `pnpm lint`, `pnpm --filter @dnr/engine test`.

## Replace the hand-written fixtures
The examples in `shared/src/api/fixtures` (the world snapshot, the three event scripts, the proof
steps) were written from the API reference, not recorded. Through your gateway, in a throwaway
yard, record the same three sessions for real (a first container that runs and exits; a container
killed for memory and restarted by its policy; a three-service Compose project with one service
unhealthy then healthy) and replace the fixtures with what Docker actually sent. Where a schema
does not fit reality (the form of a health event, the order of `oom`, `die` and `restart`, Compose
labels, a never-started time), fix the schema in `shared/src/api`, keep the mock working, re-run
`scripts/check/P0-07a.sh`, and list every difference in the handoff: these are facts the levels
will teach.

## Handoff
The check's output; the routes and message shapes exactly as built (the UI task builds against
them); image size and idle memory of the engine; every edit to a P0-02 file; anything in PLAN
section 3 that did not survive contact with the code.
