# P0-07a: the API contract and a mock engine

**Goal.** Fix, as code, every shape that crosses between the engine and the browser, with recorded
examples, and a mock engine that serves them without Docker. Then the real engine (P0-07) and the
UI (P0-09) are built at the same time against one contract, and the UI can be developed and tested
on a machine where Docker is busy or absent.

**Runs Docker: no.** Depends on P0-01 and P0-06 (both done).
Read first: `CLAUDE.md`; `docs/specs/P0-07-engine-skeleton.md` (the routes and the gateway's
`world()` and `events()` are yours to give exact shapes); `docs/handoffs/P0-06.md` and
`levels/README.md`; `docs/design/EXPERIENCE.md` sections 5.3, 6.2, 6.5, 6.8 and 7 (what the page
needs from the engine); `docs/PLAN.md` section 4 (the three verdicts).

## Files you own
`shared/src/api/**`, `shared/test/api/**`, `engine/mock/**`, `scripts/check/P0-07a.sh`,
`docs/handoffs/P0-07a.md`. You may export from `shared/src/index.ts` and add one script line
(`mock:engine`) to the root `package.json`. No new dependency: `engine` already has `fastify` and
`ws`, `shared` has `zod`. Do not touch `engine/src/**` (P0-07) or `ui/**` (P0-09).

## What to build
**1. Schemas and types** (`zod`, strict, exported with their inferred types):

| Name | Carries |
|---|---|
| `Health` | `ok`, `version`, `levels`, `yard: { reachable, version }` |
| `GameState` | player; chapters in route order, each with `id`, `title`, `station`, `premise` and its levels (`id`, `title`, `mode`, `status`: locked, open, started, passed); checklist lines earned; impact log rows |
| `LevelView` | what the browser may see of a level, templates rendered: chat, `exists`, brainstorm (and the learner's recorded guess), teach, docs link, task, hints revealed and how many remain, mode, daemon, `needs`, `show_me`, status, attempts, whether the ideal answer is unlocked. Never `verify`, never solutions |
| `StartResult` | images pulled, setup steps run, files written, files kept because they are the learner's |
| `Verdict` | `verdict` (`wrong`, `works_but_wrong`, `right`); `checks`: `{ id, type, ok, message }`; `antipatterns` that fired: `{ id, title, message, proof? }` where a proof is the ordered steps the engine took and what it saw; the impact row and checklist line earned, if any |
| `Ideal` | the Markdown and any files |
| `ResetPlan` | what a reset would remove, by kind and name |
| `WorldSnapshot` | `daemon`, `takenAt`, and for containers: id, name, image, state, health, exit code, OOM-killed, restart count, started and finished times, published ports, mounts, networks with addresses, memory and CPU limits, user, labels, Compose project and service; images: id, tags, digest, size, layer ids, created; networks: name, driver, members; volumes: name, driver, users |
| `DockerEvent` | `{ time, daemon, kind, action, id, name, attrs }` with `kind` one of container, image, network, volume and the actions the design brief's event table lists |
| `ServerMessage` | the WebSocket union: `hello`, `docker`, `world`, `pull`, `progress` |
| `ApiError` | `{ error: { code, message } }`, with the list of codes (for example `yard_unreachable`, `level_locked`, `refused_by_guard`, `not_found`) |

Also a small typed table of the routes (method, path, request schema, response schema), so the
engine and the UI both read the paths from one place.

**2. Recorded examples** under `shared/src/api/fixtures/` (TypeScript or JSON, each parsed by its
schema in a test): a fresh `GameState`; the three example levels of `levels/_examples` as
`LevelView`s (produced with the real loader, not typed by hand); one `Verdict` of each kind,
including a "works, but wrong" with a proof; a `WorldSnapshot` with 12 containers, 4 networks and 6
volumes; and three event scripts with timings, each a believable session: a first container that
runs and exits; a container killed for memory and restarted by its policy; a three-service Compose
project coming up, one service unhealthy then healthy. Field names inside events and snapshots
must follow the Docker Engine API as given in `docs/docker-docs-digest.md` or the official API
reference; where you could not confirm a field, list it in the handoff as unverified.

**3. The mock engine** (`engine/mock/`, run with `pnpm mock:engine`, default port 24300 on
127.0.0.1): serves every route in the table from the fixtures, keeps a little state in memory
(start a level, take a hint, verify cycles through the three verdicts), and on
`POST /mock/play?script=<name>` replays an event script over the WebSocket in real time, with the
matching `world` snapshots. It exits 0 on SIGTERM.

## Acceptance (`scripts/check/P0-07a.sh`, exit 0, no `docker` call)
1. `pnpm --filter @dnr/shared test` passes: every fixture parses; an unknown key is rejected; the
   three example levels render to valid `LevelView`s with no `verify` or solution text in them.
2. The mock starts on a test port, and every route in the route table answers with a body its
   schema accepts (validate in a small Node script).
3. After `POST /mock/play`, a WebSocket client receives the script's events in order, each valid.
4. SIGTERM ends the mock with exit 0; no process is left.
5. `pnpm typecheck`, `pnpm lint`, `pnpm format:check` pass; `scripts/check/P0-01.sh` and
   `scripts/check/P0-06.sh` still pass.

## Handoff
The check's output; the route table as built; every field you could not confirm against the Docker
API; every place where the P0-07 spec or the design brief had to be read one way or another, and
which way you read it.
