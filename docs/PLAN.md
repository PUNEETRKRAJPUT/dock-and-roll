# Dock and Roll: plan (draft 1, 2026-11-28)

One line: a backend intern clones this repo, runs one command, and learns Docker by doing the real
work of a small ticket-booking startup, from the first `docker run` to a zero-downtime rollout on a
three-node cluster. Everything is local. The learner types real `docker` commands in their own
terminal; a browser page tells the story, sets the task, watches what they do and judges it.

Sister project: Redis Quest. This plan reuses what worked there (seven beats per level, three
verdicts, one spec = one check = one handoff = one commit, a grading harness that plays every
solution) and changes what Docker forces us to change (section 3).

---

## 1. Who it is for, and what "done" means

**Learner.** An intern or fresh SDE1 with about six months of backend work in any one language
(Node, Java, Python or Go). Has used Git and an API framework. Has never used Docker, or has copied
a `docker run` line without understanding it. Often shaky on Linux basics: processes, signals,
ports, file permissions. From North India; reads English docs but thinks and chats in Hinglish.

**Decided on 2026-11-28 (Puneet):**
- Platforms: **Windows (inside WSL 2), Linux and macOS**. One shell everywhere: bash.
- Language: **story and chat in Hinglish (Roman script); teaching, commands, feedback and
  interview answers in plain English**, so what they learn matches the docs and the workplace.
- Story world: **a train and bus ticket booking startup** (working name SeatPakki; `docs/fiction.md`).
- Models: **Fable for the orchestrator and for every subagent.**
- Laptop budget: the game must be playable on an **8 GB laptop** and must never freeze one.

**Prerequisites the learner installs:** Docker (Desktop on Windows and Mac, Engine or Desktop on
Linux), Git, any editor. Nothing else on the host: no Node, no Python, no Java.

**Mastery outcome.** When they finish they can, without looking anything up:

1. Explain what a container is (a process with namespaces, cgroups and a layered filesystem), what
   an image is (layers, a config, a manifest, a digest), and what the client, daemon, containerd,
   runc and a registry each do.
2. Run, inspect, debug and stop containers fluently, and read an exit code, a signal and an
   `inspect` document.
3. Write a production Dockerfile for a Node, Python, Java or Go service: small, cached, non-root,
   with correct signals, a health check, no secrets, pinned bases, and say why each line is there.
4. Wire services with networks, volumes, secrets and Compose, and avoid the classic traps
   (`localhost`, `depends_on` without health, data in the writable layer, `down -v`).
5. Diagnose a broken container from symptoms: crash loops, OOM kills, wrong architecture, DNS,
   permissions, disk full, slow stops.
6. Build, tag, scan, sign and ship images through a registry and a CI pipeline with a build cache
   and multi-platform output.
7. Run a stack in production on one host: limits, logs, restarts, graceful shutdown, zero-downtime
   deploys, backups, rollbacks.
8. Operate a three-node cluster: replicas, rolling updates, node failure, secrets, placement; and
   map all of it onto Kubernetes, ECS and Cloud Run terms.
9. Review someone else's Dockerfile or Compose file and find what will hurt at scale.
10. Answer the standard Docker interview questions from experience, with numbers from their own
    impact log.

---

## 2. The idea in one picture: yards

Docker cannot be taught safely on the learner's real daemon. A beginner will run
`docker system prune -a --volumes` or `docker rm -f $(docker ps -aq)`, and on a real laptop that
destroys their own work. (Redis Quest's incident of 2026-11-19 was this class of mistake, made by us.)

So every Docker daemon the learner touches in this game is a **yard**: a Docker daemon running
inside a container (`docker:dind`), with its own images, containers, networks and volumes.

- **The dev yard** is "your laptop". It starts with the game.
- **The prod yard** is "the server in Noida". It appears in Chapter 12.
- **Three node yards** are the cluster. They appear in Chapter 13.

The learner's own `docker` CLI talks to a yard through a **Docker context**, exactly as it would
talk to a remote server at work. `./dnr shell` opens a shell with `DOCKER_CONTEXT=dnr` set, like
activating a Python virtualenv; the prompt shows `(dnr)`. Their real daemon is never used for
lessons and never changed.

What this buys:

| Problem | How yards solve it |
|---|---|
| A learner mistake wipes their real containers | Impossible: lessons run in another daemon |
| The game freezes an 8 GB laptop | Every learner container lives inside the yard's cgroup, so one `--memory` and one `--cpus` flag on the yard caps the whole game |
| Mac and Windows hide Linux (no `/var/lib/docker`, no iptables, no cgroups to read) | A yard is plain Linux on every OS, so internals, host networking and firewall lessons work everywhere |
| "Publishing on 0.0.0.0 exposes you to the WiFi" cannot be shown | The yard sits on a small network with a "neighbour's laptop" container that tries to connect |
| Swarm needs several machines | A node is a yard |
| Our own tests could hit the developer's containers | The harness runs the engine against a throwaway yard |
| The game needs root-equivalent access to the host socket | It needs none: the engine only holds the yards' API |

Measured on Puneet's Mac on 2026-11-28 (Docker Desktop, Engine 29.9.3): `docker:dind` is ready
3 seconds after start, its daemon is 29.10.1 with the containerd image store and cgroup v2, a
container runs inside it, and the idle yard uses 54 MiB. The eight Redis Quest containers running
beside it were untouched.

What it costs, and the answer:
- **A context on day one.** Chapter 0 says so plainly: "the game gave you a second Docker, called
  the yard". Contexts are a real skill; they stop being a cost in Chapter 12.
- **Published ports.** A port published inside the yard is not on the laptop's `localhost`. The
  yard container publishes `127.0.0.1:8080-8099` to the host, and a small forwarder inside the yard
  hands each to the yard's own loopback, so both `-p 8080:80` and `-p 127.0.0.1:8080:80` open in
  the learner's browser. Levels say "use ports 8080 to 8099".
- **Bind mounts.** A path in `-v` is resolved by the yard, not the laptop. The repo's `workspace/`
  folder is mounted into the yard and the engine **at the same absolute path** as on the host, so
  `-v "$(pwd)":/app` and Compose relative paths behave as they would on a normal machine.
- **`--privileged`.** A yard needs it. Hosts running rootless Docker or Podman are not supported.
- **Docker Desktop's dashboard** shows only the yard container, not what is inside. The game's own
  live map (section 6) replaces it.

To prove in task P0-02 before anything is built on it: the TLS client certificates `docker:dind`
generates work from the host through `127.0.0.1` (so the `dnr` context needs no insecure TCP); the
forwarder; the same-path mount on macOS, Linux and WSL 2; `docker compose` and `docker buildx`
against the context.

---

## 3. Architecture

```
the learner's real Docker daemon            (only ./start and ./stop talk to it, always -p dnr)
└─ compose project "dnr"
   ├─ dnr-engine     Node 24: API, verifier, serves the UI          127.0.0.1:4100
   ├─ dnr-yard       docker:dind + tools, privileged, capped        API (TLS) 127.0.0.1:23760
   │   └─ everything the learner runs: sp-* containers,             ports 127.0.0.1:8080-8099
   │      images, networks, volumes, Compose project "seatpakki"
   ├─ dnr-neighbour  alpine, "another laptop on the office WiFi"    (started by levels that need it)
   ├─ dnr-prod       a second yard, "the server"                    profile: prod    (Chapter 12)
   └─ dnr-node-1..3  three yards, the cluster                       profile: cluster (Chapter 13)
network dnr-lan connects them; volumes hold each yard's /var/lib/docker and its TLS certificates
```

**Engine** (`engine/`, TypeScript, Fastify, `ws`). Loads level files, keeps progress, talks to
yards through one module, `dockerGateway`, which is the only code allowed to call a Docker API. It
also carries the `docker`, `compose` and `buildx` CLIs for the checks that need them. It serves the
built UI as static files, so the game is one container.

**UI** (`ui/`, React + Vite, built into the engine image). No terminal in the browser: the
learner's own terminal is the point. The page reacts to what they type because the engine streams
the yard's `docker events` over a WebSocket.

**Progress** is a JSON file in `save/` on the host, the source of truth (as in Redis Quest).

**Levels** (`levels/chNN-slug/NN-slug.yaml`) are data; the engine has no code per level.

**The company's code** (`services/`) is the canonical source of the fictional system, in four
languages so the learner Dockerizes each kind once:

| Service | Language | What it teaches that the others cannot |
|---|---|---|
| `search-api` | Node.js | The main line: first Dockerfile, cache order, `npm ci`, signals |
| `fare-service` | Java (plain JDK, one file, no Maven download) | JDK-to-JRE multi-stage, JVM heap against a container limit |
| `payment-mock` | Go | A static binary in `scratch`: a 10 MB image |
| `ticket-worker` | Python | A worker with no port, pip cache, the Alpine/musl wheel trap, graceful stop of a job |
| `web` | static site behind a reverse proxy | Frontend multi-stage build, proxy config, the one published port |
| Postgres 18, Redis 8 | official images | Volumes, health, secrets, the Postgres 18 data path |

Level setup copies what a level needs from `services/` into `workspace/`, sometimes a deliberately
bad version left behind by "the previous intern".

**Safety rules, enforced in code and in CI:**
1. Only `./start` and `./stop` touch the host daemon, always with `-p dnr`. The engine has no host socket.
2. `dockerGateway` refuses any destructive call on an object that is not `sp-*`, not in Compose
   project `seatpakki`, and not labelled `com.dockandroll.managed=true`. Never a prune from the engine.
3. No test, check or harness run uses the game's own project or yard: each makes a throwaway yard
   named `dnrtest-<id>` and removes it by exact name. A tripwire check fails CI on a bare `docker`
   call in `scripts/`.

**Budget.** Defaults that fit an 8 GB laptop (Docker gets about 4 GB there):

| Piece | Memory cap | Note |
|---|---|---|
| `dnr-engine` | 256 MB | |
| `dnr-yard` | 2 GB, 2 CPUs (`DNR_LOW=1`: 1.25 GB) | Hard ceiling for everything the learner runs |
| prod yard, node yards | 512 MB each | Only while their chapters are played; the dev yard shrinks to 1 GB meanwhile |
| Disk | about 6 GB of images across the whole game; preflight wants 8 GB free | Each level lists the images it needs; the game pulls them before the level starts |

Chapter 14's local Kubernetes is the one lab that needs a 16 GB machine; it has a read-and-map path
for smaller ones.

**Ports on the host, all bound to 127.0.0.1:** 4100 game, 23760 yard API, 8080-8099 the learner's
published ports. Never 3000, 5000, 5432, 6379, 7000, 8001 (other projects and AirPlay).

---

## 4. A level: seven beats, six ways to be judged

Every level follows Redis Quest's seven beats: **chat** (a Hinglish thread: what just broke, who is
shouting), **what exists**, **brainstorm** (commit to a guess before any teaching), **teach** (short,
English, one docs link, one worked example that is not the answer), **build**, **verify**, **the
ideal way** (the reference answer beside theirs, line by line).

**Modes**

| Mode | The learner | Used for |
|---|---|---|
| `terminal` | runs docker commands in the game shell | most of Chapters 0 to 2, 5, 6 |
| `file` | writes a Dockerfile, `compose.yaml`, `.dockerignore`, a workflow, `daemon.json` in `workspace/` | Chapters 3, 4, 7, 10 |
| `oncall` | is handed a broken system and must name the cause before fixing it | Chapter 8 and one level in every later chapter |
| `review` | reads a pull request diff with planted mistakes and marks them | Chapters 4, 7, 11, Finale |
| `decision` | picks an option and writes one line of reasoning | trade-offs that state cannot prove |
| `interview` | rebuilds something from a blank file against a clock that measures and never fails them (the result says how long it took against the target), then answers follow-ups | chapter ends, Finale |

**Verifiers.** The engine does not ask "did you type the command". It does to the learner's
containers what production would do, and reports what happened.

| Type | What the engine does | Example |
|---|---|---|
| `state` | Inspects a container, image, network or volume in the yard and asserts on fields | `HostConfig.Memory` is 256 MB; the DB has no published port |
| `flag` | Checks a value the learner could only get by doing the thing | The booking id hidden in yesterday's logs; an exit code; a digest |
| `probe` | Calls the service: from the laptop side, from inside a network, or from the neighbour | `GET /health` is 200; the neighbour cannot reach 5432 |
| `drill` | Acts, then probes: restart, `kill -9`, remove and recreate, stop and time it, cold-start the stack three times, squeeze memory, cut a network | Bookings survive a recreate; stop takes under 2 s; zero crashes in three cold starts |
| `image` | Reads an image without running it: size, layers, history, user, health check, labels, files present | No `.env` or `.git` in any layer; no token in history; not root; under 150 MB |
| `build` | Builds the learner's Dockerfile, changes one source line, builds again, reads which steps were cached | The dependency layer is `CACHED` on the second build |
| `file` | Parses what they wrote (Dockerfile, the output of `docker compose config`, YAML) | `condition: service_healthy` is present; no `version:` key |
| `event` | Waits for something on the yard's event stream | `health_status: healthy`; a container died with 137 |
| `traffic` | Runs a small, capped load while a drill happens and counts failures | 0 failed requests during a redeploy |
| `quiz` | Grades a choice | decision levels |

**Three verdicts**, as in Redis Quest:
- **Wrong**: a check failed. The message names what failed in plain words and the likeliest cause.
- **Works, but wrong**: it runs today and will hurt later. An antipattern check fired. The engine
  then shows the hurt live: it recreates the container and the bookings are gone; it stops the
  container and counts ten seconds; it prints the password out of `docker history`.
- **Right**: the live map lights up, the impact log gains a line, a checklist item is earned.

Antipatterns the engine can prove, each a "works, but wrong" somewhere: runs as root; only a
`latest` tag; a secret in `ENV`, `ARG`, a layer or the Compose file; no `.dockerignore`; cache
order that reinstalls on every change; shell-form `CMD`; a database published on `0.0.0.0`; data in
the writable layer; `depends_on` with no health check; no memory limit; unbounded `json-file` logs;
the default bridge and IP addresses; `--privileged` or a mounted socket with no need; dev
dependencies in the final image; `container_name` or a fixed host port on a service that must
scale; `restart: always` hiding a crash loop; an app listening on `127.0.0.1` inside its container.

**Rules that fall out** (same as Redis Quest): every level ships a reference solution, at least
one wrong one and every "works, but wrong" it declares, and the grading harness plays them all
through the engine in a throwaway yard; feedback is written per failure, never generic; brainstorm
guesses are kept and shown back; the scaffold is real code a curious learner can read.

**Level file** (YAML, validated by `shared/`). The sketch below shows the shape only; the exact
keys are in `levels/README.md`, and `levels/_examples/` holds three complete, valid levels:

```yaml
id: ch1-05-logs-mein-sab-likha-hai
chapter: ch1
title: "Logs mein sab likha hai"
mode: terminal
daemon: dev                 # dev | prod | cluster
needs: { images: [alpine:3.24], memory_mb: 32 }
chat:                                      # Hinglish, format from docs/fiction.md section 7
  channel: "#platform"
  date: "18 November"
  messages:
    - { at: "09:31", from: vandana, text: "..." }
exists: |                                  # what is already built and must not be rebuilt
brainstorm: { prompt: "...", options: [...] }
teach: |                                   # English
task: |
setup:                                     # engine actions in the yard, all labelled
  - run: { name: sp-night-batch, image: "dnr/night-batch:1", detach: true }
hints: ["...", "..."]
verify:
  - type: flag
    answer_from: setup.night_batch.failed_booking_id
    fail: "That id is not in the logs of sp-night-batch. Did you read the stopped container too?"
  - type: state
    target: container/sp-night-batch
    checks: [{ path: State.Status, equals: exited }]
antipatterns: []
show_me: yard_map
ideal: |
checklist: "I read the logs before I restart anything."
impact: null
```

---

## 5. Curriculum: 15 stations and a finale, about 170 levels

The chapter map is a railway route across North India from the plains to the hills; station names
and each chapter's incident are in `docs/fiction.md`. Counts are targets; chapter specs fix them.
Each chapter ends with an interview level and adds lines to the learner's production checklist.

**Linux pit stops.** Many interns lack the Linux that Docker assumes. It is taught where it is
needed, inside containers, never as a lecture: processes, PID 1 and signals (Chapter 1), files,
owners and permissions (3 and 6), IP, ports, DNS and `localhost` (5), namespaces and cgroups (9).

| # | Chapter | What they can do after it | Levels |
|---|---|---|---|
| 0 | Platform ticket: setup and first run | Start the game, explain client, daemon, context, yard | 5 |
| 1 | Coaches: containers | Run, list, read logs, exec, stop, kill, inspect, limit; read exit codes | 13 |
| 2 | Drawings: images and registries | Tags, digests, layers, pull, push, a local registry, multi-arch | 10 |
| 3 | The workshop: Dockerfiles | A correct Dockerfile for the Node service, line by line | 11 |
| 4 | Lighter and faster: lean images | Cache, multi-stage, four languages, base images, build secrets | 10 |
| 5 | Tracks: networking | Ports, networks, DNS, isolation, exposure, the localhost trap | 10 |
| 6 | The parcel van: storage | Volumes, bind mounts, tmpfs, permissions, backup and restore | 10 |
| 7 | Rake composition: Compose | A whole stack in one file, with health, secrets, profiles, watch | 14 |
| 8 | Breakdown: debugging and on-call | Diagnose twelve broken systems from symptoms | 12 |
| 9 | Under the coach: internals | Namespaces, cgroups, overlay, the API, building a container by hand | 11 |
| 10 | The depot: registry, CI/CD, supply chain | Tags, CI with cache, multi-platform, SBOM, scanning, signing | 11 |
| 11 | Protection force: security | Non-root, capabilities, the socket, secrets, exposure audit | 11 |
| 12 | The main line: production on one host | Limits, logs, graceful stop, zero-downtime deploy, backup, rollback | 12 |
| 13 | The hill section: a cluster | Swarm on three nodes: replicas, rolling updates, failure, secrets | 11 |
| 14 | The summit: Kubernetes and the wider world | Map everything to Kubernetes, ECS, Cloud Run; other runtimes | 9 |
| F | The festival special: capstone | A new service from blank file to cluster, incidents, mock interviews | 9 |

### Level by level (short form: what they do, and how it is proved)

**0. Setup and first run.** (1) The preflight in the terminal is the first level: Docker reachable,
version, memory, disk, WSL. (2) `docker context ls`: two daemons, why the game gave you a yard
(flag: the server version of each). (3) `docker run hello-world`: the page reacts to the event.
(4) Client and daemon: `docker version`, `docker info` (flag). (5) A container is not a VM:
`uname -r` inside two different distro images gives one kernel (quiz).

**1. Containers.** (1) Interactive and detached, names. (2) `ps` and `ps -a`: a container lives as
long as its main process (flag: how many are stopped). (3) Logs hold the answer (flag in the logs of
a stopped container). (4) `exec`: find a file inside (flag). (5) Exit codes: three containers, three
codes, say why (flag). (6) `stop` against `kill`: the engine times the stop; `sleep` as PID 1 ignores
SIGTERM. (7) PID 1 and `--init`. (8) Environment variables with `-e` and `--env-file` (probe).
(9) `inspect` and `--format` (flag). (10) `--rm`, `rm`, cleaning up without prune. (11) Restart
policies: the engine kills the process and watches it return, or not. (12) Memory and CPU limits:
watch a 137 happen on purpose (event). (13) Interview: "decode this command", the `docker run` that
started the game.

**2. Images and registries.** (1) Image against container: ten containers, one image. (2) Tags:
the same `latest` gives two different apps after the "release" (drill on a local registry).
(3) Digests: pull by digest (flag). (4) Layers are shared: `history`, `image inspect`, two images,
one base. (5) Names: registry, namespace, repository, tag. (6) Run a registry in the yard, tag,
push, pull. (7) The registry is an HTTP API: list tags with `curl`. (8) `save` and `load` for a
machine with no internet. (9) Multi-arch: read a manifest list; the "exec format error" incident.
(10) Interview: explain a pull, step by step. Docker Hub limits and tokens are a decision level here.

**3. Dockerfiles.** (1) The first Dockerfile for `search-api`. (2) Build context and `.dockerignore`
(works-but-wrong: the engine finds `.env` in a layer). (3) `RUN`, `COPY`, `WORKDIR`. (4) `CMD` and
`ENTRYPOINT`, shell and exec form (drill: stop time). (5) `ENV` and `ARG`, and what `history` shows.
(6) `EXPOSE` publishes nothing (probe). (7) `USER`: not root, and the permission error that follows.
(8) `HEALTHCHECK` (event). (9) Labels and versions. (10) `docker build --check` and `docker init`,
compared with their own file. (11) Review: the previous intern's Dockerfile, nine mistakes.

**4. Lean images.** (1) Cache order, proved by the build verifier. (2) Cache mounts. (3) Multi-stage
for the frontend: build with Node, serve static files. (4) Go into `scratch`. (5) Java: JDK to JRE.
(6) Python: slim, wheels, the Alpine trap. (7) Base images: full, slim, Alpine, distroless, hardened;
a size table from their own builds (impact log). (8) Pinning: tags move, digests do not. (9) Build
secrets: a private package token that never lands in a layer (image check). (10) Interview: cut
this 1.2 GB image under 150 MB against the clock.

**5. Networking.** (1) Publishing a port; who can reach it (probe from the neighbour). (2) Bind to
127.0.0.1. (3) The default bridge: IP yes, names no. (4) Your own network: DNS by name. (5) The
localhost trap (oncall: the API cannot find the database). (6) The app listens on 127.0.0.1 inside
the container (oncall). (7) Two networks: the web tier cannot reach the database (probe).
(8) `host` and `none`. (9) From a container to the machine: `host.docker.internal`. (10) Under the
hood, first look: a veth pair, a bridge, a NAT rule, read from the yard.

**6. Storage.** (1) The writable layer dies with the container (drill: bookings vanish). (2) Named
volumes (drill: they survive). (3) Anonymous volumes pile up: find the orphans. (4) Bind mounts for
development and the hidden `node_modules`. (5) Read-only mounts and tmpfs. (6) Owners and
permissions across a bind mount. (7) Postgres 18 moved its data path (oncall: the upgrade that lost
data). (8) Back up and restore a volume; a logical dump done properly. (9) Where does it live on
disk: `docker system df`, a look in `/var/lib/docker`. (10) Disk full (oncall).

**7. Compose.** (1) Five `docker run` lines become one file. (2) Project names and what `up` and
`down` create and remove. (3) Service names are DNS names. (4) `.env`, `env_file`, `environment`:
which wins (flag puzzles). (5) `depends_on` is not "ready" (drill: three cold starts).
(6) Health checks and `service_healthy`. (7) Secrets as files. (8) Volumes and `down -v` (they lose
data on purpose, after a backup). (9) Two networks in Compose. (10) Profiles for debug tools.
(11) Override files for production. (12) Compose Watch for the edit-save loop. (13) One-off jobs: a
migration that must finish first. (14) Scaling a service, and what `container_name` and a fixed
port do to it. Review and interview close the chapter inside these.

**8. Debugging and on-call.** Twelve broken systems; name the cause, then fix. Exit 1 (a missing
variable); 127 (a bad command); 126 (a permission); 137 (the JVM heap against the limit); "Up" but
dead (no health check); wrong architecture; logs filled the disk; a ten-second stop; the wrong time
zone on a ticket (UTC against IST); permission denied as non-root; "I pushed a fix but the old code
runs" (stale tag, cached layer, pull policy); a network that two stacks both claim. Tools taught on
the way: `logs --since`, `inspect --format`, `events`, `stats`, `top`, `diff`, `cp`, a debug
container that joins another's namespaces.

**9. Internals.** In the yard, as root on a Linux box. (1) A container is a process: find it from
the host side. (2) Namespaces: `lsns`, `nsenter`. (3) cgroups v2: read the memory limit Docker
wrote. (4) Build a container by hand: a root filesystem, `unshare`, `chroot`. (5) Overlay: mount
two layers yourself. (6) An image is tarballs and JSON: unpack one, check a digest. (7) dockerd,
containerd, shim, runc: the process tree. (8) The API is HTTP on a socket: `curl` it. (9) A
published port is a NAT rule. (10) Capabilities and seccomp: a blocked system call. (11) Interview:
"what happens when you type docker run", end to end. A decision level covers Podman, containerd and
the OCI specifications.

**10. Registry, CI/CD, supply chain.** (1) A tagging scheme: version, commit, never only `latest`.
(2) A registry with a login. (3) A pull-through mirror, the office answer to Docker Hub limits.
(4) The GitHub Actions workflow (file check against the current official actions). (5) A build cache
that survives a clean machine: export to the registry, import on the prod yard (build verifier).
(6) Multi-platform by cross-compiling. (7) SBOM and provenance. (8) Scanning, and fixing by changing
the base. (9) Signing, and refusing to run an unsigned image. (10) Build once, promote by tag.
(11) `bake` for the whole repo.

**11. Security.** (1) Root in a container, and what a bind mount of `/` lets it do (in the yard).
(2) Non-root, read-only root filesystem, tmpfs. (3) Drop capabilities. (4) The socket is the machine
(a container with the socket takes over the yard). (5) What `--privileged` gives away. (6) Find five
leaked secrets. (7) Exposure audit from the neighbour. (8) Limits as defence: a fork bomb against
`--pids-limit`. (9) Minimal images and how to debug one with no shell. (10) Rootless mode and user
namespaces (decision, with a demo). (11) Review: a full security review of the stack.

**12. Production on one host.** The prod yard arrives; the learner deploys to it through a context.
(1) Deploy from the laptop to the server. (2) Configuration from outside the image. (3) Limits sized
from `docker stats`. (4) Logs: stdout only, the `local` driver, rotation. (5) Graceful shutdown: a
redeploy under load drops requests, then does not (traffic). (6) Health checks that mean something.
(7) Zero-downtime on one host: blue and green behind the proxy (traffic). (8) Rollback by digest.
(9) Reboot the server: what comes back (drill: the yard restarts). (10) Scheduled volume backups.
(11) `daemon.json`: log options, live restore, a mirror. (12) Decision: a database in a container
in production, or a managed one.

**13. A cluster.** Three node yards. (1) Why one host is not enough (the festival rush kills the
prod yard). (2) `swarm init` and join. (3) Services and replicas. (4) The overlay network and
service discovery. (5) A published port answers on every node. (6) Rolling update under load, with
rollback on failure (traffic). (7) Kill a node: tasks move (drill). (8) Managers and quorum: lose
one of three, then one of one. (9) Secrets and configs. (10) A stack from a Compose file, and why it
needs a registry and the older file format. (11) Drain a node; placement; where state must not go.

**14. Kubernetes and the wider world.** Not a Kubernetes course: a bridge. (1) The map: every
Docker idea and its Kubernetes name. (2) A pod is containers sharing namespaces, which they did by
hand in Chapter 8. (3) Their Compose file becomes manifests. (4) Optional lab on a 16 GB machine:
deploy to a local cluster, roll an update. (5) Why Kubernetes does not run Docker, and why their
images run anyway. (6) ECS and Cloud Run: what their Dockerfile becomes there (decision).
(7) Podman and nerdctl. (8) Tests with real dependencies in containers. (9) Building images inside
CI: socket, dind, rootless builders (decision).

**Finale.** A new service arrives as a blank folder. (1) to (4) Containerize, compose, harden and
pipeline it against the clock. (5) Roll it onto the cluster under load with zero failed requests.
(6) Six incidents drawn at random. (7) The big review: one pull request, twelve problems. (8) Three
mock interviews with follow-up questions. (9) "Leave the yard": run the stack on their real daemon,
then the portfolio page: the checklist, the impact log, and a `workspace/` that is a real
multi-service repository they can push to GitHub.

---

## 6. What the learner sees

- **The route map.** Stations for chapters, signals for levels, a train that moves.
- **The chat.** Each level opens as a thread from the cast, in Hinglish. The mentor's "chai break"
  messages carry the intuition; the teach panel carries the facts.
- **The live map.** Built from the yard's event stream: containers (state, health, restarts,
  memory), networks and who is attached, volumes and who mounts them, published ports, images as
  stacked layers with shared layers marked. Type `docker run` in the terminal and a coach rolls onto
  the map within a second. This is the game's signature and its main teaching tool: Docker's state
  is invisible, and here it is drawn.
- **After a build:** the layer cake, with what was cached and what was rebuilt.
- **The verdict:** which check failed, in a sentence, and for "works, but wrong" the replay of the
  engine proving it.
- **The impact log and the checklist**, growing through the game; the portfolio page at the end.
- Visual language: the Indian railway platform. Yellow station boards for chapter titles, dot-matrix
  departure boards for live state, ticket stubs for levels, reservation charts for tables. The
  design brief is its own task (`docs/design/EXPERIENCE.md`), written with the UI skill before any
  screen is built.

Also planned, small: `./dnr status`, `./dnr check` and `./dnr hint`, so a learner short on memory
can play with the browser closed.

---

## 7. Repo layout

```
start, stop, dnr            bash entry points (preflight, compose -p dnr, the game shell)
docker/                     compose.game.yaml, engine.Dockerfile, yard.Dockerfile, forwarder
engine/  ui/  shared/       pnpm workspace (TypeScript strict)
levels/chNN-slug/*.yaml     level files;  levels/_examples/
solutions/<level-id>/       right, wrong-*, works-but-wrong-* (scripts and files) for the harness
services/                   the company's code, canonical, with the "previous intern" variants
workspace/                  the learner's working copy (contents ignored by git)
save/                       progress (ignored by git)
scripts/check/<id>.sh       one check per task;  scripts/check/lib/yard.sh makes throwaway yards
docs/                       PLAN.md, BUILD.md, fiction.md, docker-docs-digest.md, specs/, handoffs/, design/
```

---

## 8. Build order

1. **Phase 0, the platform** (`docs/BUILD.md`): the yard and the start scripts first, because
   everything stands on them; then schema, engine, verifiers, UI shell, harness, CI.
2. **Chapters 0 to 3.** Milestone 1 is Phase 0 plus these four chapters, about 39 levels: enough to
   prove every verifier type except `traffic`, on all three platforms.
3. **Three to five testers**, at least one on Windows and one on an 8 GB laptop. Watch, do not help.
   Fix Chapter 0 until nobody is stuck before their first container.
4. Chapters 4 to 8, then the prod yard and Chapters 9 to 12, then the cluster and 13, 14, the Finale.
5. A published multi-arch game image, so learners pull instead of building. Needs Puneet's
   decision on where it is published.

## 9. Risks and open decisions

- **Windows.** Nobody on this project has a Windows machine. WSL 2 path handling and port
  forwarding are the likeliest breakage. A Windows tester is needed before Milestone 1 is called done.
- **Nested Docker.** Proven on Docker Desktop for Mac. To prove on Linux (CI) and WSL 2.
- **Download size on slow connections.** Each level declares its images; the game pulls ahead and
  shows progress. Base images are chosen small and shared across services.
- **Docs drift.** `docs/docker-docs-digest.md` is dated 2026-11-28. Re-check the relevant pages
  before writing each chapter; Docker's own docs moved a lot in 2026 (the overview page and the
  Node.js guide are gone).
- **Company name.** SeatPakki is a working name until the fiction bible's check is read. The
  learner prefix `sp-` and Compose project `seatpakki` follow it; changing them is cheap until
  content exists.
- **Chapter 14 depth.** Kubernetes is a bridge here, not a course. A sister game is the honest
  answer for anyone who wants more.
- **Publishing.** The repo is private-or-public and the image registry are Puneet's calls.

## 10. How it gets built

Same discipline as Redis Quest, same reasons (a session limit or a day off must cost nothing):
one board (`docs/BUILD.md`), one spec per task (`docs/specs/`), one check per task
(`scripts/check/`), one handoff per agent run (`docs/handoffs/`), one commit per task by the
orchestrator. `CLAUDE.md` has the rules every agent follows.

Two rules are specific to this machine: **only one agent at a time may run Docker** (Puneet's Mac
has 16 GB, his Redis Quest game is usually running, and Docker has 7.7 GiB), and agents that only
write code or content run in parallel freely.
