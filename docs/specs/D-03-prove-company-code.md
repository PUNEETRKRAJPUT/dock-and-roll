# D-03: prove the company's code in a yard

**Goal.** P0-04 wrote `services/` without Docker: the Java was never compiled, the Python packages
never installed, the SQL never loaded, the nginx config never read. Before any chapter is written
on top of that code, run all of it for real inside a yard, fix what is broken, and write down the
numbers and behaviours the chapters will teach.

**Runs Docker: yes. You are the only agent running Docker right now.**
Read first: `CLAUDE.md` (all of it, especially the yard rules and "No registry in a check");
`docs/handoffs/P0-04.md` (what is unverified); `docs/handoffs/P0-02.md` (how to use
`scripts/check/lib/yard.sh`, `yard_up`, `yard_seed`, `YARD_REGISTRY`); `services/README.md`.

## Files you own
`scripts/check/D-03.sh`, `docs/handoffs/D-03.md`. You may fix real defects in `services/**` that
this proving finds; list every change with the failure that justified it, and re-run
`scripts/check/P0-04.sh` afterwards. There are still no Dockerfiles, Compose files or
`.dockerignore` under `services/`: use plain `docker run` with stock images and mounted source, or
throwaway build files kept outside `services/` (under the test yard's own workspace).

## Budget and safety
- Host pulls from Docker Hub: at most these, once each, and nothing else: one JDK 21 image (choose
  the smallest official `eclipse-temurin` variant that exists for amd64 and arm64), one Python slim
  and one Python Alpine image of the same current version, `postgres:18`, one small Redis 8 image,
  `nginx:stable-alpine`. `node:24-alpine` and `alpine:3.24` are already here. Before pulling, read
  the remaining allowance with a HEAD request as `docs/handoffs/P0-02.md` describes, and stop if it
  is under 30. Leave these images on the host: the grading harness will need them.
- Everything runs in one throwaway yard made with `yard_up`, images copied in with `yard_seed`.
  Give the yard `DNR_YARD_MEMORY=1500m`; every container inside gets a limit (256 MB or less,
  except the Java compile step, 512 MB). Free disk on this Mac is about 17 GB: check it before and
  after, and remove the yard and its volumes when done.
- Containers may need the internet for PyPI and npm. If the test yard blocks that, use the
  documented way to allow it for this task and say so; never unblock Docker Hub for the yard's daemon.
- Never touch `redis-quest-*`; never the project name `dnr`; no prune; no remove by pattern;
  cleanup through a trap; no commit. Another agent is writing `shared/src/api/**` and
  `engine/mock/**` now, and soon others will write `engine/src/**` and `ui/**`: leave those alone.

## What to prove
1. **`fare-service`**: compiles with JDK 21 and runs; `/health` and `/fare` answer; `FARE_CACHE_MB`
   holds memory as it says; under a memory limit smaller than what it holds it is killed and the
   container shows exit code 137 with `OOMKilled` true; it exits cleanly on `docker stop`.
2. **`payment-mock`**: if Go is on the host, cross-compile for Linux and the yard's architecture with
   `CGO_ENABLED=0` and run the binary in `alpine:3.24`; `/pay` honours `FAIL_RATE`, `LATENCY_MS` and
   the idempotency key. If Go is absent, say "not proven".
3. **`ticket-worker`**: packages install on the slim image; with Redis beside it, a job pushed to
   `tickets:queue` becomes a PDF; the time printed on the ticket with `TZ` unset and with
   `TZ=Asia/Kolkata` (copy both out and report what each shows); it finishes the ticket in hand on
   `docker stop`. Then the same install on the Alpine image: does anything compile or fail? This
   settles whether Chapter 4's "Alpine wheel trap" exists for these packages; if it does not, find
   and report one widely used package that really fails or compiles from source there, with the
   error text, or say plainly that you found none.
4. **`db/init.sql`** loads into `postgres:18` with the data volume mounted at `/var/lib/postgresql`;
   row counts match the P0-04 handoff; `pg_isready` works as a health check; the data survives
   removing and recreating the container with the same volume, and is gone without it.
5. **`search-api`** against that Postgres and Redis: search, a booking, the queue job, and the
   ticket made by the worker: the whole path once, on a user-defined network, by service name.
6. **`web`**: the built `dist` served by `nginx:stable-alpine` with `proxy/nginx.conf`; `nginx -t`
   passes; `/api/search` reaches `search-api` through the proxy.
7. **Numbers to record** (for the story's placeholders in `docs/fiction.md` section 8): for each
   service, memory at idle and start time; stop time against the yard's grace period; the size of
   each stock image used. Measured, with the command beside each.

## Acceptance (`scripts/check/D-03.sh`, exit 0, one line per item)
A re-runnable, hermetic-for-images check of items 1, 3 (slim only), 4, 5 and 6 in a throwaway yard,
seeded from the host, cleaning up through a trap, leaving `redis-quest-*` and the Docker contexts as
they were. Steps that need PyPI or npm print "skipped: no internet" instead of failing when those
are unreachable. It should finish in about three minutes.

## Handoff
The check's output; every defect found and how it was fixed; the measured numbers; the Alpine
answer with evidence; exact image tags and digests used; anything in `docs/fiction.md` or
`docs/PLAN.md` the facts contradict.
