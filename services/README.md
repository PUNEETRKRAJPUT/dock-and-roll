# SeatPakki: the system

Five small services in four languages, a Postgres database and a Redis. This is the company's code
as it stands today: it runs on one server, started by hand. There is no Dockerfile here and no
Compose file. Writing those is the job.

```
                        browser
                           |
                           v
                    +-------------+
                    |     web     |  nginx: serves the built page, passes /api/ on
                    |   port 80   |
                    +-------------+
                           |  /api/...   (host written in web/proxy/nginx.conf)
                           v
                    +-------------+   FARE_URL      +---------------+
                    | search-api  | --------------> | fare-service  |  Java, port 8081
                    |   Node.js   |                 +---------------+
                    |  port 3000  |   PAYMENT_URL   +---------------+
                    |             | --------------> | payment-mock  |  Go, port 4000
                    +-------------+                 +---------------+
                      |         |
        DATABASE_URL  |         |  REDIS_URL
                      v         v
              +----------+   +---------+   REDIS_URL   +----------------+
              | Postgres |   |  Redis  | <------------ | ticket-worker  |  Python, no port
              |   5432   |   |  6379   |               +----------------+
              +----------+   +---------+                       |
               db/init.sql    search cache,                    v  OUTPUT_DIR
                              tickets:queue                PDF tickets
```

One booking, end to end: `web` shows the page; `search-api` finds departures and seats and asks
`fare-service` for prices; the booking holds its seats while `payment-mock` takes the money; the
booking is confirmed in Postgres; a job goes onto `tickets:queue` in Redis; `ticket-worker` takes it,
writes the PDF and "sends" the message.

| Piece | Folder | Language | Port | Health | Needs |
|---|---|---|---|---|---|
| `web` | `web/` | static page behind nginx | 80 | `GET /health` | `search-api` at the name in `nginx.conf` |
| `search-api` | `search-api/` | Node.js 24 | 3000 | `GET /health` | nothing; uses what is configured |
| `fare-service` | `fare-service/` | Java 21 | 8081 | `GET /health` | nothing |
| `payment-mock` | `payment-mock/` | Go | 4000 | `GET /health` | nothing |
| `ticket-worker` | `ticket-worker/` | Python 3 | none | heartbeat file | Redis |
| Postgres | `db/init.sql` | SQL | 5432 | | |
| Redis | | | 6379 | | |

**Which variable connects what**

| Set on | Variable | Example | Without it |
|---|---|---|---|
| `search-api` | `DATABASE_URL` | `postgres://user:password@db:5432/seatpakki` | A built-in list of 16 departures; bookings go to a file under `DATA_DIR` |
| `search-api` | `REDIS_URL` | `redis://redis:6379` | No cache, and no ticket is ever queued |
| `search-api` | `FARE_URL` | `http://fare-service:8081` | Built-in fares with no surge |
| `search-api` | `PAYMENT_URL` | `http://payment-mock:4000` | Bookings are confirmed with no payment |
| `ticket-worker` | `REDIS_URL` | `redis://redis:6379` | It exits with code 1 |
| `web` (dev only) | `API_URL` | `http://localhost:3000` | Vite sends `/api` to `localhost:3000` |

Each service reads its settings from environment variables only, listens on `0.0.0.0`, logs one JSON
object per line on stdout and nothing to files, and on SIGTERM finishes the work in hand and exits 0
within 5 seconds. Each folder's `README.md` lists every variable and endpoint.

**The data.** `db/init.sql` makes the tables and loads 12 cities, 4 operators, 30 routes, 200 daily
trips and their seats; `bookings` starts empty. Times are stored in UTC and shown in IST. The official
postgres image runs the file by itself if it is placed in `/docker-entrypoint-initdb.d`, and only when
its data directory is empty.
