# ticket-worker

Takes ticket jobs from the Redis list `tickets:queue`, writes a PDF ticket with one QR code per
passenger, then "sends" the message through ChitthiHub (a fake: sending is a log line).
Python 3.11 or newer, three pinned packages (`requirements.txt`). In the story Tanuj wrote it in a week.
Run: `pip install -r requirements.txt`, then `python worker.py`. It has no port and no endpoints.

| Variable | Default | Meaning |
|---|---|---|
| `REDIS_URL` | none, required | The queue, like `redis://redis:6379`. Not set or not reachable at start: exits 1 |
| `OUTPUT_DIR` | `./tickets` | Where `<booking id>.pdf` is written. Not writable at start: exits 1 |
| `TZ` | whatever the system says | The time zone the departure time is printed in. Jobs carry UTC |
| `SEND_DELAY_MS` | `500` | How long "sending" one message takes |
| `HEARTBEAT_FILE` | `/tmp/ticket-worker.heartbeat` | Rewritten after every wait on the queue, about every 2 seconds |
| `HEARTBEAT_MAX_AGE_S` | `15` | Read by `healthcheck.py` only: how old the heartbeat may be |
| `APP_VERSION` | `0.1.0` | Logged at start |

Health: `python healthcheck.py` exits 0 if the heartbeat file is fresh and 1 if it is old or missing.
The heartbeat stops while Redis is away.

A job is the JSON that `search-api` pushes: `booking_id`, `passenger`, `phone`, `trip_id`, `operator`,
`mode`, `from`, `to`, `class`, `seats`, `fare_total`, `departs_at` (a UTC instant).

On SIGTERM it finishes the ticket in hand and exits 0, within about 2 seconds when idle.
Logs: one JSON object per line on stdout.
