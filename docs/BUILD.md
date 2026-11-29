# Build board

The first file any session reads. Status is changed **only by the orchestrating session**, after it
has run the task's check itself. Statuses: `todo` · `in progress` · `blocked` · `done`.
Each agent run uses the smallest model that does the job well, Fable otherwise (CLAUDE.md, Models);
every task finished before 2026-11-29 was done with Fable.

## Milestone 1 (what testers get first)
Phase 0 platform, then Chapters 0 to 3 (about 39 levels: setup, containers, images, Dockerfiles).
That proves the yard on three platforms and every verifier type except `traffic`. Then three to
five testers, at least one on Windows and one on an 8 GB laptop. Then Chapters 4 to 14 and the Finale.

## How to resume after a session limit
**Read `docs/SESSIONS.md` first.** Since 2026-11-29 the build runs in small daily sessions, one
packet at a time, from what is left of Puneet's usage limit; that file has the rules and the order.

1. Read this file. 2. Run `scripts/check/all.sh` (once it exists); believe it over the board.
3. Read `.claude-session-cache.md`. 4. Continue from the first task that is `in progress`, then
`todo`, in wave order. Specs are in `docs/specs/`, handoffs in `docs/handoffs/`.

## Phase 0: platform

| id | task | wave | runs Docker | status | spec | check | handoff |
|---|---|---|---|---|---|---|---|
| P0-01 | Repo skeleton: pnpm workspace (`engine`, `ui`, `shared`), TypeScript base, lint, format, vitest, `scripts/dev/check.sh` | 1 | no | done (check run by the orchestrator: PASS; not yet run on Linux or WSL) | specs/P0-01 | check/P0-01.sh | handoffs/P0-01 |
| P0-02 | The yard: yard image, `docker/compose.game.yaml`, `start`, `stop`, `dnr`, preflight, port forwarder, TLS context, `scripts/check/lib/yard.sh` | 1 | **yes** | done (check run by the orchestrator on 2026-11-29: 20 of 20, with no registry; proven on Docker Desktop for Mac only, not on native Linux, WSL 2 or x86_64) | specs/P0-02 | check/P0-02.sh | handoffs/P0-02 |
| P0-03 | Fiction bible: company, cast, calendar, route map, railway-to-Docker words, Hinglish style guide | 1 | no | done (check passes; names searched, not trademark-cleared) | specs/P0-03 | check/P0-03.sh | handoffs/P0-03 |
| P0-04 | The company's code, version 0: `services/` in four languages plus the static site, no Dockerfiles | 1 | no | done (check run by the orchestrator: passes; Java never compiled, SQL never loaded, see D-03) | specs/P0-04 | check/P0-04.sh | handoffs/P0-04 |
| P0-05 | Design brief: `docs/design/EXPERIENCE.md`, the railway-platform visual language and every screen | 1 | no | done (check passes; nothing has been rendered yet) | specs/P0-05 | check/P0-05.sh | handoffs/P0-05 |
| P0-06 | Level file schema, loader, validator, example levels (`shared/`) | 2 | no | done (check run by the orchestrator: PASS; the three example levels are validated as data, never played in a yard) | specs/P0-06 | check/P0-06.sh | handoffs/P0-06 |
| P0-07a | The API contract as code (`shared/src/api`), recorded examples, and a mock engine that needs no Docker | 2 | no | done (check run by the orchestrator: PASS; the yard fixtures are hand-written from the API reference, to be re-recorded from a real yard in P0-07) | specs/P0-07a | check/P0-07a.sh | handoffs/P0-07a |
| P0-07 | Engine skeleton: health, progress file, level loading, WebSocket, `dockerGateway` (TLS to the yard, allowlist, labels), event stream, world snapshot | 2 | **yes** | todo | specs/P0-07 | check/P0-07.sh | |
| P0-08 | Verifier engine 1: `state`, `flag`, `probe`, `event`, `file`, `quiz`, antipatterns, three verdicts | 3 | **yes** | todo | to write | | |
| P0-09 | UI shell: route map, level view (seven beats), chat, verdict, live yard map; first version per the design brief's keep list, built against the mock engine | 3 | no | paused half written (files in the working tree and on local branch `wip/paused-2026-11-29`; no check, no handoff) | specs/P0-09 | check/P0-09.sh | |
| P0-10 | Verifier engine 2: `drill`, `image`, `build`, `traffic` | 4 | **yes** | todo | to write | | |
| P0-11 | Grading harness: plays every level's right, wrong and works-but-wrong solutions in a throwaway yard and prints the truth table | 4 | **yes** | todo | to write | | |
| P0-12 | CI: build, lint, level validation, checks and the harness on Linux x86_64 and arm64; tripwire for bare `docker` calls | 5 | no | todo | to write | | |

Waves run in order. Tasks in a wave own disjoint files and may run together, **except that only one
task marked "runs Docker" runs at a time on this Mac.** A task may start early if everything it
depends on is `done`.

## Content (after Phase 0)

| id | task | status |
|---|---|---|
| C0 | Chapter 0, setup and first run (5 levels) with reference and wrong solutions | todo |
| C1 | Chapter 1, containers (13) | todo |
| C2 | Chapter 2, images and registries (10) | todo |
| C3 | Chapter 3, Dockerfiles (11) | todo |
| T1 | Tester round on Milestone 1: three to five interns, one on Windows, one on 8 GB | todo |
| C4 to C14, CF | The remaining chapters and the Finale; each gets its plumbing tasks when its spec is written | todo |

## Follow-ups (small, not blocking)

| id | task | status |
|---|---|---|
| D-01 | Run every item in section 18 of `docs/docker-docs-digest.md` in a yard and move what holds into the verified sections, with the command and output | todo |
| D-03 | Prove the company's code in a yard: compile and run `FareService.java`, install `ticket-worker`'s packages on a slim and an Alpine base, load `init.sql` into `postgres:18`, load `nginx.conf` into nginx (spec: specs/D-03) | paused part-way (service fixes in the working tree, unverified; images already on this Mac) |
| D-04 | Bring the code and the fiction together before the chapters that need it: the eight-minute seat hold as a Redis key, `payment-mock` callbacks that can go missing or arrive twice | todo |
| D-02 | A published multi-arch game image so learners pull instead of build (needs Puneet's choice of registry and repo visibility) | todo |

## Decisions log (newest first)
- 2026-11-29 Puneet paused the build to save tokens and will ask for work day by day. The two running
  agents (UI shell, D-03) were stopped; the test yard D-03 left was removed by exact names with
  `yard_down`; their unfinished files stay in the working tree with a snapshot on the local branch
  `wip/paused-2026-11-29`. `docs/SESSIONS.md` now cuts the remaining work into packets with measured
  token costs: eleven packets to a first playable game (Chapters 0 and 1), six more to Milestone 1.
- 2026-11-29 After the API contract (P0-07a): the ideal answer opens after a pass or three attempts
  (the plan, not the brief); the player's name can be changed later, the id never; Milestone 1 adds
  no route for settings (the browser keeps them), reset-all, live check progress or layer-cake
  data; the engine task re-records the yard fixtures from a real yard and fixes any schema that
  does not fit what Docker really sends.
- 2026-11-29 The yard is accepted. What P0-02 established on this Mac: the certificates `docker:dind`
  generates already name `127.0.0.1` and `localhost`, so the context needs no insecure TCP; the
  forwarder is `socat`, one listener per port; `DOCKER_HOST` beats `DOCKER_CONTEXT`, so the game shell
  unsets it; containers and builds in the yard resolve names through a forwarder at 169.254.53.53
  instead of 8.8.8.8 (simulated with port 53 rejected, never tried on a really blocked network);
  the yard does not restart by itself; `./stop --reset` removes the images `./start` built. Test
  yards are cut off from public registries by default (`YARD_REGISTRY=1` lifts it). Docker Hub's own
  header for this address said `100;w=3600`, one hour, where the docs page says 6 hours: the digest
  records both. Still unproven: native Linux, WSL 2, x86_64, rootless detection against a real one.
  CI must pull `alpine:3.24` on the host once before the checks.
- 2026-11-29 Incident: Docker Hub answered `429 Too Many Requests` to this Mac. Each throwaway test
  yard started with no images and pulled `hello-world`, `nginx:stable-alpine` and `alpine:3.24`;
  the yard task's repeated runs and the orchestrator's own used up the anonymous allowance (100
  pulls per 6 hours per address), and the host daemon was blocked with them. Nothing was damaged;
  running containers and local images were unaffected. Rules from now on (CLAUDE.md): no check
  pulls inside a throwaway yard, images are copied from the host with `yard_seed`; the grading
  harness (P0-11) reuses one image store across levels instead of a fresh yard each time; the game
  itself takes a registry mirror address from the environment, for offices and hostels behind one
  address. Chapter 10's mirror level is this incident, told honestly.
- 2026-11-29 From P0-06's handoff: chat threads are 3 to 10 messages in the schema (6 to 10 when a
  level opens a scene, 3 to 5 for a follow-on); two messages may share a minute; setup never
  overwrites a learner's file (P0-07 spec); the example levels are valid data but unplayed until
  the engine and the harness exist.
- 2026-11-29 Words settled after the design brief found plan and fiction disagreeing: a **yard** is a
  Docker daemon and nothing else; a registry is a **depot**; a volume is a **parcel van**. The
  interview clock measures and never fails the learner. The page is designed as a night platform
  (dark ground, board yellow and LED amber as foreground), with a 640 to 1023 px layout so it fits
  beside a terminal on a 1366 px laptop. For Milestone 1 the UI builds the brief's "keep" list only
  (lanes, coaches and states, the board view, the event list, three verdicts, the wrong-shell block).
- 2026-11-29 P0-04 found that every Python package `ticket-worker` pins ships pure or musllinux
  wheels, so the Alpine wheel trap planned for Chapter 4 may not trigger with them. Chapter 4's spec
  must find a package that really fails on musl, in a yard, or teach that level another way. Not
  tested in a container yet.
- 2026-11-28 Measured while checking the updated Docker Baby doc: the default `docker stop` grace
  period is 10.2 s on a plain Engine 29.10.1 (inside a yard), as the docs say, but 3.2 s on Docker
  Desktop for Mac (Engine 29.9.3). `--timeout 10` gives 10.2 s on both. No docs page explains the
  Desktop number (the 29.7.0 notes mention a new `default-stop-timeout` daemon option). Rule for the
  game: a drill that times a stop compares against a baseline measured in the same yard, never
  against an absolute number. Also confirmed on a real daemon: the `node` user in `node:24-alpine`
  (uid 1000); exit codes 125, 126, 127; 137 with `OOMKilled=true` under `--memory 16m`; 143 for a
  clean stop with `--init`; loopback present with `--network none`; `node:24-alpine` with no command
  and no terminal exits 0 at once.
- 2026-11-28 The yard is proven on this Mac: `docker:dind` ready in 3 s, inner daemon 29.10.1,
  containerd image store, cgroup v2, idle at 54 MiB, a container ran inside it; a client container
  with the host socket mounted reached the host daemon (not used by the design, checked as the
  fallback). Redis Quest's eight containers were untouched. Images now on this Mac from that:
  `docker:dind` (430 MB) and `docker:cli` (212 MB).
- 2026-11-28 Every learner-facing Docker daemon is a yard (PLAN section 2). Reasons: a beginner's
  prune cannot reach their real containers; one memory cap on the yard bounds the whole game; Linux
  internals are visible on every OS; a node or a server is just another yard; our own tests cannot
  touch the developer's containers; the engine needs no host socket. Costs accepted: a context on
  day one, a port forwarder, a same-path mount, `--privileged`.
- 2026-11-28 Puneet's decisions: platforms are Windows (WSL 2), Linux and macOS; Hinglish story with
  English teaching; a train and bus ticket booking startup; Fable for the orchestrator and every
  subagent; the repository is `PUNEETRKRAJPUT/dock-and-roll`. The laptop must never be pushed to a
  stop: one Docker-running agent at a time.
- 2026-11-28 The old "Docker Baby" document was re-checked against the official docs and rewritten
  as a Claude Doc ("Docker Baby (2026 edition)"); 23 corrections are listed at its top. The research
  behind it is `docs/docker-docs-digest.md`, the fact source for all game content.
