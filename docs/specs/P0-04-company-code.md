# P0-04: the company's code, version 0

**Goal.** The fictional startup's system as real, small, readable source in `services/`: five
services in four languages and a database seed. The learner never writes this code; they
containerize it. There are **no Dockerfiles, no Compose files and no `.dockerignore`** in this task:
writing those is the game.

**Runs Docker: no.** Another agent is using Docker now. You verify what the host can verify (Node 24
and `python3` are installed; Go and Java are not) and list the rest as owed.

Read first: `CLAUDE.md`, `docs/PLAN.md` section 3 (the services table) and section 5 (so you know
what each chapter will ask of this code), `docs/fiction.md` if it exists (names of cities and people).

## Files you own
`services/**`, `scripts/check/P0-04.sh`, `docs/handoffs/P0-04.md`. Nothing else.

## What to build
Every service: reads its configuration from environment variables only; listens on `0.0.0.0`; logs
one JSON object per line to stdout and nothing to files; has `GET /health` (except the worker);
handles SIGTERM by finishing what is in flight and exiting 0 within 5 seconds; has a `README.md` of
at most 25 lines listing its variables, port and endpoints; is at most a few hundred lines.

| Folder | Language and dependencies | Does |
|---|---|---|
| `services/search-api` | Node 24, ES modules. Dependencies: `fastify`, `pg`, `redis`. `package.json` and a real `package-lock.json`. Port 3000. | `GET /search?from=&to=&date=` returns trips with seats left, from Postgres when `DATABASE_URL` is set, else from a small built-in list. Caches in Redis when `REDIS_URL` is set. `POST /bookings` writes a booking to Postgres (or to a JSON file under `DATA_DIR` when there is no database: this is what the storage chapter loses on purpose). Calls `FARE_URL` and `PAYMENT_URL` when set. `node --test` tests for the pure logic. |
| `services/fare-service` | Java 21, one file `FareService.java`, JDK only (`com.sun.net.httpserver`), no Maven or Gradle. Port 8081. | `GET /fare?trip=&class=&date=` returns a fare with a surge rule by date. `FARE_CACHE_MB` allocates and holds that many megabytes at start (the memory-limit levels need it). |
| `services/payment-mock` | Go, standard library only, `go.mod` with no requirements. Port 4000. | `POST /pay` succeeds or fails by `FAIL_RATE`, after `LATENCY_MS`. Idempotent on an `Idempotency-Key` header. |
| `services/ticket-worker` | Python 3, `requirements.txt` with pinned versions: `redis`, `qrcode`, `reportlab`. No port. | Pops jobs from the Redis list `tickets:queue`, writes a PDF ticket with a QR code to `OUTPUT_DIR`, logs that the message was "sent". Finishes the current ticket on SIGTERM. Writes a heartbeat file a health check can read. |
| `services/web` | A tiny Vite project in plain JavaScript (one dependency, `vite`), with `package-lock.json`. Builds to `dist/`. | One page: search form, results, book button, calling `/api/...`. Plus `proxy/nginx.conf`: serves `dist`, proxies `/api` to `search-api:3000`. |
| `services/db` | `init.sql` | Schema and a seed small enough to load in a second: about 12 North Indian cities, 30 routes, 200 trips, seats, an empty bookings table. |

Also `services/README.md`: one page, the system in a diagram made of text, which variable connects
what, and the ports.

Keep it honest and plain: no frameworks beyond those named, no build tooling beyond those named, no
tests beyond `search-api`'s. Time zone: store UTC, show IST; the debugging chapter needs a ticket
that prints the wrong time when `TZ` is unset, so format times in `ticket-worker` with the process
time zone, not a hard-coded one.

## Acceptance (`scripts/check/P0-04.sh`, exit 0, no `docker` call in it)
1. Every folder and file in the table exists; no `Dockerfile`, `compose*.y*ml` or `.dockerignore`
   anywhere under `services/`.
2. `search-api`: `npm ci` in a temporary copy succeeds from the lockfile, `node --test` passes, the
   server starts on a test port (24200), answers `/health` and `/search` from its built-in list,
   and exits 0 within 5 seconds of SIGTERM. Kill it by its own pid in a trap.
3. `web`: `npm ci` and `npm run build` in a temporary copy produce `dist/index.html`.
4. `ticket-worker`: `python3 -m py_compile` passes on every `.py` file.
5. `fare-service` and `payment-mock`: the files exist and are non-trivial; print "compile not
   verified on this host" for each.
6. `services/db/init.sql` has `CREATE TABLE` for cities, routes, trips, seats and bookings.
Temporary copies go under a `mktemp -d` folder that the script removes. Never leave `node_modules`
inside `services/`.

## Handoff
The check's output; exactly what is unverified (the Go and Java code have not been compiled, the
Python dependencies have not been installed, the SQL has not been loaded) so a later Docker-running
task can prove them in a yard.
