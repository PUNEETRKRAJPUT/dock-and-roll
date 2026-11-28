# P0-02: the yard

**Goal.** One command gives the learner a second Docker daemon (a "yard", PLAN section 2) that their
own `docker` CLI reaches through a context, with published ports and bind mounts behaving as on a
normal machine, and that can be created and destroyed without touching anything else on the host.
Everything else in the game stands on this, so prove each claim with a command.

**Runs Docker: yes. You are the only agent running Docker right now.**
Read first: `CLAUDE.md` (all of it), `docs/PLAN.md` sections 2 and 3, the newest entries of the
decisions log in `docs/BUILD.md`.

## Files you own
`docker/yard.Dockerfile`, `docker/yard/**`, `docker/compose.game.yaml`, `start`, `stop`, `dnr`,
`scripts/preflight.sh`, `scripts/check/lib/yard.sh`, `scripts/check/P0-02.sh`,
`docs/handoffs/P0-02.md`. You may append `.dnr/` to `.gitignore` if it is not there.
Do not touch anything else. `engine/`, `ui/`, `shared/` belong to another task running now.

## Safety, before anything else
- Puneet's own game is running on this Mac as containers named `redis-quest-*`. Never stop, remove,
  restart, exec into or reuse them. Before and after your work, record `docker ps --format
  '{{.ID}} {{.Names}}' | sort`; the `redis-quest-*` lines must be identical. Put both in the handoff.
- While developing, never use the project name `dnr`. Use `DNR_PROJECT=dnrtest-p002` and test ports.
  Remove what you create by exact name. No prune, no `docker rm $(...)`, no `docker volume rm` by pattern.
- Every container you start has a memory limit. At most one yard at a time. Images you may pull:
  the `docker:*-dind` tag you pin (a `docker:dind` is already here), `alpine:3.24`, `hello-world`,
  `nginx:stable-alpine`. Nothing else without saying why in the handoff.

## Interfaces (later tasks depend on these names)
Environment variables, all with defaults, read by `start`, `stop`, `dnr` and the Compose file:

| Variable | Default | Meaning |
|---|---|---|
| `DNR_PROJECT` | `dnr` | Compose project and prefix: `<project>-yard`, `<project>-lan`, volumes `<project>-yard-data`, `<project>-yard-certs` |
| `DNR_API_PORT` | `23760` | Host port (127.0.0.1) for the yard's TLS Docker API |
| `DNR_PORT_BASE` | `8080` | First of 20 host ports (127.0.0.1) the learner's published ports appear on |
| `DNR_GAME_PORT` | `4100` | Reserved for the engine (added by P0-07); only check it is free |
| `DNR_YARD_MEMORY` | `2g` (`1250m` when `DNR_LOW=1`) | Memory cap of the yard container |
| `DNR_YARD_CPUS` | `2` | CPU cap of the yard container |

- **Yard image** (`docker/yard.Dockerfile`): from a pinned `docker:<version>-dind` tag that exists for
  amd64 and arm64 (check with `docker buildx imagetools inspect`, record the digest). Adds only what
  later chapters need on "the machine": `bash`, `curl`, `socat` (or your forwarder), `iproute2`,
  `util-linux` (for `nsenter`, `lsns`, `unshare`), `procps`. A wrapper entrypoint starts the
  forwarder, then hands over to the image's own entrypoint so its TLS setup is unchanged.
- **Docker context**: `./start` creates or updates a context named after the project (`dnr`) that
  points at `tcp://127.0.0.1:$DNR_API_PORT` with the client certificates the yard generated, copied
  to `.dnr/certs/` (mode 600). TLS must verify; no insecure TCP. Find out from the image's
  entrypoint script whether `127.0.0.1` is in the server certificate and what variable adds names.
  `./start` also records the host's current context name in `.dnr/host-context`.
- **Published ports**: inside the yard a forwarder listens on `0.0.0.0:(10000+p)` and connects to the
  yard's `127.0.0.1:p`, for the 20 ports from `DNR_PORT_BASE`; Compose publishes
  `127.0.0.1:p -> (10000+p)`. So a learner container published as `-p 8080:80` **and** one published
  as `-p 127.0.0.1:8081:80` both answer on the laptop's `localhost`. Nothing but these ports and the
  API is published.
- **Same-path mount**: the repo's `workspace/` is mounted in the yard at the same absolute path as on
  the host, read-write.
- **Network**: a bridge network `<project>-lan`. The yard is attached with the alias `yard`.
- **`./start`**: runs `scripts/preflight.sh`, builds the yard image if needed, `docker compose -p
  "$DNR_PROJECT" -f docker/compose.game.yaml up -d`, waits for the inner daemon, sets up the context,
  prints what it did and the next step (`./dnr shell`). Safe to run twice.
- **`./stop`**: `compose down` (volumes kept, context kept). `./stop --reset` also removes the two
  volumes, `.dnr/` and the context, after the user types the project name.
- **`./dnr`**: `shell` (a subshell of the user's own shell, bash or zsh, with `DOCKER_CONTEXT` set and
  `(dnr)` in the prompt; leaving it restores everything), `ssh` (a root bash inside the yard, via
  the host context recorded at start), `status` (yard up or down, inner Docker version, memory used
  against the cap, which of the 20 ports are in use).
- **`scripts/preflight.sh`**: Docker CLI present; daemon reachable; server at least 25.0; Compose at
  least 2.24; memory available to Docker (warn under 3.5 GB and suggest `DNR_LOW=1`); 8 GB disk free
  (warn); the ports free (say which is taken); WSL detected and the repo under `/mnt/` (warn: slow
  mounts, clone inside the Linux home); rootless Docker or Podman detected (stop with a clear
  sentence: the game needs `--privileged`). When Docker is missing, print the official install link
  for the detected OS from `docs/docker-docs-digest.md` section 2. Exit codes: 0 ok, 1 blocked.
- **`scripts/check/lib/yard.sh`** (sourced by every later check): `yard_up <id>` starts project
  `dnrtest-<id>` on ports from 24100 and prints or exports how to reach it; `yard_down <id>` removes
  it by exact names and its context; a trap cleans up on exit. Refuses an empty id and the name `dnr`.

## Acceptance (`scripts/check/P0-02.sh`, exit 0, prints one line per item)
In a throwaway project, on this Mac:
1. `start` succeeds from a clean state and again when already running.
2. Through the context: `docker version` shows a server different from the host's; `docker run --rm
   hello-world` works.
3. `nginx:stable-alpine` published as `-p <a>:80` answers `curl` on the host; a second one published
   as `-p 127.0.0.1:<b>:80` answers too.
4. A bind mount of a folder under `workspace/` shows a host file inside the container, and a file
   written inside appears on the host.
5. `docker compose` (through the context) brings up a one-service file that uses a relative bind
   path, and `docker build` builds a two-line Dockerfile from a host folder.
6. The yard container's memory limit equals `DNR_YARD_MEMORY`.
7. `dnr status` and `dnr ssh -- docker ps` (or your non-interactive form) work; `dnr shell -c
   'docker context show'` (or your form) prints the project's context.
8. `stop --reset` leaves no container, network, volume, context or `.dnr/` entry of the project.
9. The list of `redis-quest-*` containers (ids and names) is identical before and after.
Then run `preflight.sh` alone and show its output.

## Not required here
The engine service, the prod yard, the cluster, Windows testing. But write the scripts for Linux and
WSL 2 as well as macOS (bash 3.2 rules in CLAUDE.md), and list in the handoff every line you could
not test off a Mac.

## Handoff
`docs/handoffs/P0-02.md`: the check's output; the pinned tag and digest; what you found about the
certificate names; the forwarder you chose and why; start time and idle memory; every surprise. If a
claim in PLAN section 2 turned out false, say so plainly at the top: the plan changes, not the facts.
