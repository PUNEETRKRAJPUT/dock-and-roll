# fare-service

Turns a seat into a price. Java 21, one file, JDK only (`com.sun.net.httpserver`): no Maven, no Gradle.
In the story it is Bhavna's.
Build: `javac -d out FareService.java`. Run: `java -cp out FareService`. Listens on `0.0.0.0:8081`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT`, `HOST` | `8081`, `0.0.0.0` | Where it listens |
| `FARE_CACHE_MB` | `0` | Megabytes of memory it fills at start and keeps for as long as it runs |
| `WARMUP_MS` | `0` | Milliseconds it waits before it starts listening |
| `RUSH_DATES` | empty | Travel dates that count as rush days, like `2027-03-12,2027-03-13` |
| `APP_VERSION` | `0.1.0` | The version `/health` reports |

Endpoints:
- `GET /health`: status, version, the size of the fare cache and the JVM's heap limit.
- `GET /fare?trip=DEL-LKO-0610&class=CHAIR&date=2027-03-12`, optionally with `&km=500`: the fare in rupees.
  Without `km`, a distance is derived from the trip id, so one trip always costs the same.

Fare = km x the rate for the class (CHAIR 1.6, EXEC 2.9, SEATER 1.4, SLEEPER 1.9) x surge, plus Rs 20.
Surge is a rule table by travel date: Friday x1.25, Saturday or Sunday x1.10, a rush date x1.40. Rules
that match multiply, and the result never passes x1.5. A trip id ending in `-FS` is a festival special:
it never surges.

On SIGTERM it gives open requests 2 seconds, then exits 0. Logs: one JSON object per line on stdout.
