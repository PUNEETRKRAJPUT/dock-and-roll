# search-api

SeatPakki's search and booking API: from, to and date in; departures with seats left out.
Node 24, ES modules, three dependencies (`fastify`, `pg`, `redis`). In the story it is Shashwat's.
Run: `npm ci`, then `node src/server.js`. Test: `node --test`. Listens on `0.0.0.0:3000`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT`, `HOST` | `3000`, `0.0.0.0` | Where it listens |
| `DATABASE_URL` | not set | Postgres, like `postgres://user:password@db:5432/seatpakki`. Not set: a small built-in timetable, and bookings in a file |
| `DATABASE_PASSWORD_FILE` | not set | A file that holds the database password; it replaces the one in `DATABASE_URL` |
| `DATA_DIR` | `./data` | Where `bookings.json` is written when there is no database |
| `REDIS_URL` | not set | Search cache, and the list `tickets:queue` that `ticket-worker` reads. Optional |
| `CACHE_TTL_SECONDS` | `30` | How long a search stays cached. `0` turns the cache off |
| `FARE_URL` | not set | `fare-service`, like `http://fare-service:8081`. Not set or not answering: built-in fares, no surge |
| `PAYMENT_URL` | not set | `payment-mock`, like `http://payment-mock:4000`. Not set: payment is skipped |
| `LOG_LEVEL`, `APP_VERSION` | `info`, `0.1.0` | Log detail; the version `/health` reports |

Endpoints: `GET /health` (503 when a configured database is down), `GET /cities`,
`GET /search?from=DEL&to=LKO&date=2027-03-12`, `GET /bookings`, `GET /bookings/:id`, and `POST /bookings` with
`{"tripId":"DEL-LKO-0610","date":"2027-03-12","class":"CHAIR","seats":1,"passenger":"Meera","phone":"9876543210"}`.

A booking holds its seats for 8 minutes while payment runs, then is confirmed or marked `payment_failed`.
It exits 1 at start if the database cannot be reached or `DATA_DIR` cannot be written. On SIGTERM it
finishes open requests and exits 0. Logs: one JSON object per line on stdout, nothing in files.
