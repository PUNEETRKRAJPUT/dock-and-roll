# Dock and Roll: conventions for every agent and session

Read in this order before doing anything: `docs/BUILD.md` (the task board), `.claude-session-cache.md`
(where the last session stopped), then the spec for your task in `docs/specs/`. `docs/PLAN.md` is the
full design; read the sections your spec points to, not the whole thing.

## What this is
A local, story-driven game that teaches Docker from zero to production expert, for Indian backend
interns. The learner types real `docker` commands in their own terminal; a browser page tells the
story, sets tasks and judges the result. Fictional train and bus ticket startup. Nothing hosted.
No AI, LLM or agent content anywhere in the game.

## Hard constraints
- **Platforms: macOS (Apple Silicon and Intel), Linux (x86_64 and arm64), Windows inside WSL 2.**
  Never hard-code an image platform; every image the game uses must exist for `linux/amd64` and
  `linux/arm64`. Scripts are `#!/usr/bin/env bash`, must run under bash 3.2 (macOS) and bash 5
  (Linux, WSL): no associative arrays, no `mapfile`, no GNU-only flags, and no `sed -i` (BSD and GNU
  disagree; write to a temp file and move it).
- **Yards.** Everything the learner does with Docker happens in a yard: a Docker daemon inside a
  `docker:dind` container (PLAN section 2). The host's own daemon is touched only by `./start` and
  `./stop`, always with `-p dnr`. The engine has no host socket.
- **One door to Docker.** In the engine, only `dockerGateway` calls a Docker API or CLI. It refuses a
  destructive call on anything that is not named `sp-*`, not in Compose project `seatpakki`, and not
  labelled `com.dockandroll.managed=true`. The engine never prunes.
- **Tests never share.** A check or test that needs Docker makes its own throwaway yard with
  `scripts/check/lib/yard.sh` (named `dnrtest-<id>`) and removes it by exact name. Never the game's
  project `dnr`, never a bare `docker compose`, never a prune, never a `docker rm` by pattern. Puneet's
  Redis Quest game runs on this Mac: nothing named `redis-quest-*` may be stopped, removed or used.
- **No registry in a check.** A throwaway yard starts with no images, and Docker Hub allows an
  anonymous address 100 pulls per 6 hours: on 2026-11-29 our own test runs used that up and this
  Mac could not pull anything. A check never pulls inside a throwaway yard; it copies what it needs
  from the host's image store with `yard_seed` (in `scripts/check/lib/yard.sh`), and the host pulls
  an image at most once. Prefer `alpine:3.24` for anything a check can do with it.
- **Laptop budget.** This Mac has 16 GB, Docker has 7.7 GiB and about 20 GB of disk is free. **Only
  one agent at a time runs Docker**, and your spec says whether you are that agent. Every container
  you start has a memory limit. Build sequentially. Do not pull an image over 500 MB unless your spec
  names it. Remove what you started; leave images your spec says later tasks need.
- **Ports on the host, all bound to 127.0.0.1:** 4100 game, 23760 dev-yard API, 8080-8099 the
  learner's published ports. Tests use 24100 and up. Never 3000, 5000, 5432, 6379, 7000, 8001.
- **Stack:** Node 24, TypeScript strict, pnpm workspace (`engine/`, `ui/`, `shared/`), Fastify, `ws`,
  `dockerode`, `zod`, `yaml`, React with Vite, vitest. The learner needs only Docker, Git and bash on
  the host: never require Node, Python or anything else there.
- **Names:** learner containers, networks and volumes are `sp-*`; learner images are `sp/<name>:<tag>`;
  the learner's Compose project is `seatpakki`; game-owned objects are `dnr-*` and carry
  `com.dockandroll.managed=true`.
- **Language:** chat and story text in Hinglish, following `docs/fiction.md`. Teach, task, hints,
  feedback and the ideal answer in plain English. Commands and technical terms are never translated.
  No emoji in learner-facing text.
- **Secrets:** none. Passwords and tokens in levels are fixtures and say so.

## How a yard differs from a normal machine (level writers must know)
- The learner's published ports must be 8080 to 8099. A port in that range that nothing is
  listening on gives the browser an empty reply, not "connection refused".
- A bind mount works only for paths under `workspace/`. Any other host path is an empty folder
  inside the container, with no error.
- The yard starts its daemon with a `--dns` flag. A `dns` key in the yard's `daemon.json` conflicts
  with it and the daemon will not start, so no level may ask for that key. Other keys are fine.
- From a container on a network the learner made inside the yard, the name `yard` does not resolve;
  public names do.
- The yard is a plain Docker Engine: `docker stop` waits the documented 10 seconds there, while
  Docker Desktop itself waited 3.2 seconds when measured. Never state a number of seconds in a
  check; compare with a baseline taken in the same yard.

## Facts
Never invent a Docker fact. A fact is allowed if it is in `docs/docker-docs-digest.md`, or on an
official docs page (put the URL in your handoff), or you ran it yourself in a yard (paste the command
and its output in your handoff). Anything else is written as "not verified" in the handoff and does
not go into learner-facing text. Section 18 of the digest lists what is known to be unverified.

## How work happens (one task = one spec = one check = one handoff = one commit)
1. Your task has a spec at `docs/specs/<id>-<slug>.md`. It lists the files you own. Do not touch files
   outside that list; if you must, stop and say so in your handoff instead.
2. Build it. Make `scripts/check/<id>.sh` pass (`chmod +x`, exit 0 on success, print what it
   verified). Run it yourself before you hand off, and paste the output in the handoff.
3. Write `docs/handoffs/<id>.md`: what you did, what you verified (commands and results), what you
   did not do, what surprised you, what the next agent must know. Always, even on a clean finish.
4. Do **not** edit `docs/BUILD.md` status columns and do **not** commit. The orchestrating session
   runs your check, reads your handoff, commits, and flips the board.

Two things that bite if forgotten: run `pnpm format` before you hand off (P0-01's check covers the
whole tree, so one unformatted file of yours turns it red); and only one task per wave may change
`pnpm-lock.yaml`, so add a dependency only if your spec names it, and say so in your handoff.

## Models
Puneet's rule since 2026-11-29: the orchestrator picks the smallest model that will do each piece
of work well, and Fable for the rest. (His first instruction, Fable for everything, is replaced.)
- **Fable**: the orchestrator; anything where a wrong design is expensive later: the engine and its
  guard, the verifiers, level and chapter design, the first chapter's levels (they set the bar),
  security-sensitive work, reviews.
- **Sonnet** (`model: "sonnet"`): well-specified building: UI from the design brief, checks and CI,
  proving tasks, the grading harness, filling levels from a chapter brief and a template once
  exemplars exist, summaries.
- **Haiku** (`model: "haiku"`): lookups, listing, formatting, mechanical edits.
Record the model used for each task in `docs/BUILD.md`. If a cheaper model's work fails its check
twice, redo that piece with the next model up rather than a third try.

## Commits (orchestrator only)
One commit per task on `main`. Message: `<task id>: <what>` in the imperative, body if useful, ending:
`Co-Authored-By: puneets-hermes-agent <puneets-hermes-agent@users.noreply.github.com>`

Before the first commit of a session, `git config user.email` must print a `users.noreply.github.com`
address (repo-local; the Mac's global identity is his work account and must not appear here). The
`gh` login on this Mac cannot write to his personal repositories; push over SSH:
`git push git@github-personal:PUNEETRKRAJPUT/dock-and-roll.git main`. Puneet asked on 2026-11-29 for
each task to be pushed as soon as it is committed; push `main` only, never force.

## Style
TypeScript strict. No default exports except where a framework requires one. Small modules. Comments
say why, not what. Learner-facing sentences are short and concrete.
