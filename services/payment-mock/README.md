# payment-mock

A fake payment gateway, standing in for ChuktaPay so payments can be tested with no real money.
Go, standard library only (`go.mod` has no requirements). In the story it is Pawan's.

Build: `go build -o payment-mock .`. Run: `./payment-mock`. Listens on `0.0.0.0:4000`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT`, `HOST` | `4000`, `0.0.0.0` | Where it listens |
| `FAIL_RATE` | `0` | The share of payments it declines, from `0` (none) to `1` (all) |
| `LATENCY_MS` | `0` | Milliseconds it waits before it answers each payment |
| `APP_VERSION` | `0.1.0` | The version `/health` reports |

Endpoints:
- `GET /health`: status, version, and the two settings above.
- `POST /pay` with `{"booking_id":"SPABCDEF","amount":820,"currency":"INR"}`:
  200 and `"status":"paid"` with a `payment_id`, or 402 and `"status":"failed"` with a reason.

Send an `Idempotency-Key` header and a retry is safe: the same key always gets the first answer back,
with the header `Idempotent-Replay: true`. `search-api` uses the booking id as the key. The answers are
kept in memory only, so a restart forgets them.

On SIGTERM it finishes open requests (up to 4 seconds) and exits 0. Logs: one JSON object per line on
stdout.
