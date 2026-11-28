#!/usr/bin/env bash
# P0-04: the company's code in services/ is all there, and what this host can run does run.
# It starts no container. It needs node, npm and python3. Go and Java are compiled only when the
# host already has a compiler; when it does not, the script says "compile not verified on this host".
# Everything it writes goes under one mktemp folder, which it removes. The one server it starts
# listens on 127.0.0.1:24200 and is stopped by its own pid.
set -u
cd "$(dirname "$0")/../.." || exit 1

PORT=24200
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
note() { echo "note  $1"; }
show() { tail -n 15 "$1" | while IFS= read -r line; do echo "        $line"; done; }

work="$(mktemp -d "${TMPDIR:-/tmp}/dnr-p0-04.XXXXXX")" || exit 1
server_pid=""
cleanup() {
  if [ -n "$server_pid" ] && kill -0 "$server_pid" 2>/dev/null; then
    kill -KILL "$server_pid" 2>/dev/null
  fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

for tool in node npm python3; do
  command -v "$tool" >/dev/null 2>&1 || { echo "FAIL  this check needs $tool on the PATH"; exit 1; }
done

# ---- 1. Every file is there, and nothing that the learner is meant to write ----------------------
files="README.md
search-api/package.json search-api/package-lock.json search-api/README.md
search-api/src/server.js search-api/src/app.js search-api/src/config.js search-api/src/logic.js
search-api/src/timetable.js search-api/src/store-memory.js search-api/src/store-postgres.js
search-api/src/cache.js search-api/src/clients.js
search-api/test/logic.test.js search-api/test/config.test.js
fare-service/FareService.java fare-service/README.md
payment-mock/main.go payment-mock/go.mod payment-mock/README.md
ticket-worker/worker.py ticket-worker/healthcheck.py ticket-worker/requirements.txt ticket-worker/README.md
web/package.json web/package-lock.json web/index.html web/vite.config.js web/src/main.js
web/src/style.css web/proxy/nginx.conf web/README.md
db/init.sql"
count=0
missing=0
for f in $files; do
  count=$((count + 1))
  if [ ! -s "services/$f" ]; then bad "services/$f is missing or empty"; missing=$((missing + 1)); fi
done
[ "$missing" -eq 0 ] && ok "all $count expected files exist under services/"

forbidden="$(find services \( -iname 'dockerfile*' -o -iname '*compose*.yml' -o -iname '*compose*.yaml' -o -iname '.dockerignore' \) -print)"
if [ -z "$forbidden" ]; then
  ok "no Dockerfile, Compose file or .dockerignore anywhere under services/"
else
  bad "services/ must not contain: $(echo "$forbidden" | tr '\n' ' ')"
fi

leftovers="$(find services \( -name node_modules -o -name __pycache__ -o -name dist -o -name '*.class' \) -prune -print)"
if [ -z "$leftovers" ]; then
  ok "no node_modules, dist, __pycache__ or .class files left in services/"
else
  bad "build leftovers in services/: $(echo "$leftovers" | tr '\n' ' ')"
fi

for s in search-api fare-service payment-mock ticket-worker web; do
  lines=$(wc -l <"services/$s/README.md" | tr -d ' ')
  if [ "$lines" -le 25 ]; then ok "$s/README.md is $lines lines"; else bad "$s/README.md is $lines lines, the limit is 25"; fi
done

if node -e '
  const deps = (file, key) => Object.keys(require(file)[key] || {}).sort().join(",");
  const api = deps("./services/search-api/package.json", "dependencies");
  const web = deps("./services/web/package.json", "dependencies") + deps("./services/web/package.json", "devDependencies");
  if (api !== "fastify,pg,redis") { console.log("search-api depends on: " + api); process.exit(1); }
  if (web !== "vite") { console.log("web depends on: " + web); process.exit(1); }
' >"$work/deps.log" 2>&1; then
  ok "search-api depends on fastify, pg and redis only; web on vite only"
else
  bad "unexpected npm dependencies: $(cat "$work/deps.log")"
fi

pins=$(grep -c -E '^(redis|qrcode|reportlab)==[0-9][0-9.]*$' services/ticket-worker/requirements.txt)
total=$(grep -c -v -E '^[[:space:]]*(#|$)' services/ticket-worker/requirements.txt)
if [ "$pins" -eq 3 ] && [ "$total" -eq 3 ]; then
  ok "ticket-worker/requirements.txt pins redis, qrcode and reportlab and nothing else"
else
  bad "ticket-worker/requirements.txt must be exactly redis, qrcode and reportlab, each pinned with =="
fi

# ---- 2. search-api: install from the lockfile, test, run, stop -----------------------------------
cp -R services/search-api "$work/search-api"
if (cd "$work/search-api" && npm ci --no-audit --no-fund) >"$work/api-ci.log" 2>&1; then
  ok "search-api: npm ci installs from package-lock.json"
  if (cd "$work/search-api" && node --test) >"$work/api-test.log" 2>&1; then
    ok "search-api: node --test passes ($(sed -n 's/.* pass \([0-9][0-9]*\)$/\1/p' "$work/api-test.log" | tail -n 1) tests)"
  else
    bad "search-api: node --test fails"; show "$work/api-test.log"
  fi

  cat >"$work/probe.mjs" <<'EOF'
// Asks the running search-api one question and exits 0 only if the answer is right.
const [base, what] = process.argv.slice(2);
const get = async (path) => {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(3000) });
  return { status: response.status, body: await response.json() };
};
try {
  if (what === 'health') {
    const { status, body } = await get('/health');
    if (status !== 200 || body.status !== 'ok' || body.service !== 'search-api') throw new Error(JSON.stringify(body));
    console.log(`status ${body.status}, trips from the ${body.trips} list`);
  } else {
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const { status, body } = await get(`/search?from=DEL&to=LKO&date=${today}`);
    const seats = body.trips?.[0]?.classes?.[0]?.seatsLeft;
    if (status !== 200 || body.source !== 'built-in' || !(seats > 0)) throw new Error(JSON.stringify(body).slice(0, 300));
    console.log(`${body.trips.length} departures from DEL to LKO on ${today}, ${seats} seats left on the first`);
  }
} catch (error) {
  console.log(error.message);
  process.exit(1);
}
EOF

  (cd "$work/search-api" && HOST=127.0.0.1 PORT=$PORT DATA_DIR="$work/data" exec node src/server.js) >"$work/api.log" 2>&1 &
  server_pid=$!
  up=0
  tries=0
  while [ "$tries" -lt 50 ] && kill -0 "$server_pid" 2>/dev/null; do
    if node "$work/probe.mjs" "http://127.0.0.1:$PORT" health >"$work/health.log" 2>&1; then up=1; break; fi
    tries=$((tries + 1))
    sleep 0.2
  done
  if [ "$up" -eq 1 ]; then
    ok "search-api: starts on 127.0.0.1:$PORT and /health answers ($(cat "$work/health.log"))"
    if node "$work/probe.mjs" "http://127.0.0.1:$PORT" search >"$work/search.log" 2>&1; then
      ok "search-api: /search answers ($(cat "$work/search.log"))"
    else
      bad "search-api: /search gave the wrong answer: $(cat "$work/search.log")"
    fi

    before=$SECONDS
    kill -TERM "$server_pid"
    tries=0
    while [ "$tries" -lt 80 ] && kill -0 "$server_pid" 2>/dev/null; do tries=$((tries + 1)); sleep 0.1; done
    if kill -0 "$server_pid" 2>/dev/null; then
      bad "search-api: still running 8 seconds after SIGTERM"
      kill -KILL "$server_pid" 2>/dev/null
      wait "$server_pid" 2>/dev/null
    else
      wait "$server_pid"
      code=$?
      took=$((SECONDS - before))
      if [ "$code" -eq 0 ] && [ "$took" -le 5 ]; then
        ok "search-api: exits 0 after SIGTERM (within ${took}s; the limit is 5)"
      else
        bad "search-api: after SIGTERM it exited $code in ${took}s; wanted exit 0 within 5 s"
      fi
    fi
    server_pid=""

    if node -e '
      const lines = require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(Boolean);
      for (const line of lines) { const o = JSON.parse(line); if (o === null || typeof o !== "object") throw new Error(line); }
      console.log(lines.length);
    ' "$work/api.log" >"$work/loglines.log" 2>&1; then
      ok "search-api: every line it logged is one JSON object ($(cat "$work/loglines.log") lines)"
    else
      bad "search-api: a log line is not JSON"; show "$work/api.log"
    fi
  else
    bad "search-api: did not answer /health on 127.0.0.1:$PORT (is the port taken?)"; show "$work/api.log"
    if kill -0 "$server_pid" 2>/dev/null; then kill -KILL "$server_pid" 2>/dev/null; fi
    wait "$server_pid" 2>/dev/null
    server_pid=""
  fi
else
  bad "search-api: npm ci fails"; show "$work/api-ci.log"
fi

# ---- 3. web: install from the lockfile and build -------------------------------------------------
cp -R services/web "$work/web"
if (cd "$work/web" && npm ci --no-audit --no-fund) >"$work/web-ci.log" 2>&1; then
  ok "web: npm ci installs from package-lock.json"
  if (cd "$work/web" && npm run build) >"$work/web-build.log" 2>&1 && [ -s "$work/web/dist/index.html" ]; then
    ok "web: npm run build makes dist/index.html and $(find "$work/web/dist/assets" -type f | wc -l | tr -d ' ') asset files"
  else
    bad "web: npm run build did not make dist/index.html"; show "$work/web-build.log"
  fi
else
  bad "web: npm ci fails"; show "$work/web-ci.log"
fi
if grep -q 'proxy_pass http://search-api:3000/;' services/web/proxy/nginx.conf; then
  ok "web: proxy/nginx.conf passes /api/ to search-api:3000 (the file was not loaded by an nginx)"
else
  bad "web: proxy/nginx.conf does not pass /api/ to search-api:3000"
fi

# ---- 4. ticket-worker: every Python file compiles ------------------------------------------------
for py in services/ticket-worker/*.py; do
  if PYTHONPYCACHEPREFIX="$work/pycache" python3 -m py_compile "$py" >"$work/py.log" 2>&1; then
    ok "ticket-worker: python3 -m py_compile ${py##*/}"
  else
    bad "ticket-worker: ${py##*/} does not compile"; show "$work/py.log"
  fi
done
note "ticket-worker: its packages were not installed and the worker was not run by this check"

# ---- 5. fare-service and payment-mock: real files; compiled only if this host can ----------------
java_file=services/fare-service/FareService.java
java_lines=$(wc -l <"$java_file" | tr -d ' ')
java_ok=1
for marker in 'com.sun.net.httpserver' '"/fare"' '"/health"' 'FARE_CACHE_MB' 'addShutdownHook'; do
  grep -q -F -- "$marker" "$java_file" || { bad "fare-service: FareService.java has no $marker"; java_ok=0; }
done
if grep -E '^import ' "$java_file" | grep -q -v -E '^import (java\.|com\.sun\.net\.httpserver\.)'; then
  bad "fare-service: FareService.java imports something outside the JDK"; java_ok=0
fi
if [ "$java_ok" -eq 1 ] && [ "$java_lines" -ge 150 ]; then
  ok "fare-service: FareService.java is $java_lines lines, JDK imports only, with /fare, /health, FARE_CACHE_MB and a shutdown hook"
elif [ "$java_ok" -eq 1 ]; then
  bad "fare-service: FareService.java is only $java_lines lines"
fi
javac_major=0
if command -v javac >/dev/null 2>&1; then
  # On a Mac with no JDK, /usr/bin/javac is a stub that only prints how to install one.
  if [ "$(uname -s)" != "Darwin" ] || /usr/libexec/java_home >/dev/null 2>&1; then
    javac_major=$(javac -version 2>&1 | sed -n 's/^javac \([0-9][0-9]*\).*/\1/p' | head -n 1)
    [ -n "$javac_major" ] || javac_major=0
  fi
fi
if [ "$javac_major" -ge 21 ]; then
  if javac -d "$work/fare-out" "$java_file" >"$work/javac.log" 2>&1; then
    ok "fare-service: compiles with javac $javac_major"
  else
    bad "fare-service: javac fails"; show "$work/javac.log"
  fi
else
  note "fare-service: compile not verified on this host (no JDK 21 or newer here)"
fi

go_file=services/payment-mock/main.go
go_lines=$(wc -l <"$go_file" | tr -d ' ')
go_ok=1
for marker in '"/pay"' '"/health"' 'FAIL_RATE' 'LATENCY_MS' 'Idempotency-Key' 'SIGTERM'; do
  grep -q -F -- "$marker" "$go_file" || { bad "payment-mock: main.go has no $marker"; go_ok=0; }
done
if grep -q -E '^[[:space:]]*require' services/payment-mock/go.mod; then
  bad "payment-mock: go.mod has requirements; it must have none"; go_ok=0
fi
if [ "$go_ok" -eq 1 ] && [ "$go_lines" -ge 120 ]; then
  ok "payment-mock: main.go is $go_lines lines, go.mod has no requirements, with /pay, /health, FAIL_RATE, LATENCY_MS and Idempotency-Key"
elif [ "$go_ok" -eq 1 ]; then
  bad "payment-mock: main.go is only $go_lines lines"
fi
if command -v go >/dev/null 2>&1; then
  mkdir -p "$work/payment-mock"
  cp services/payment-mock/main.go services/payment-mock/go.mod "$work/payment-mock/"
  if (cd "$work/payment-mock" && export GOTOOLCHAIN=local GOFLAGS=-mod=mod && go vet ./... && go build -o "$work/payment-mock/payment-mock" .) >"$work/go.log" 2>&1; then
    ok "payment-mock: go vet and go build pass with $(go version | awk '{print $3}') (this host happens to have Go)"
  else
    bad "payment-mock: go vet or go build fails"; show "$work/go.log"
  fi
else
  note "payment-mock: compile not verified on this host (no Go here)"
fi

# ---- 6. The database seed has the five tables ----------------------------------------------------
for table in cities routes trips seats bookings; do
  if grep -q -i -E "^CREATE TABLE $table \(" services/db/init.sql; then
    ok "db/init.sql has CREATE TABLE $table"
  else
    bad "db/init.sql has no CREATE TABLE $table"
  fi
done
note "db/init.sql was not loaded into a Postgres by this check"

if [ "$fail" -eq 0 ]; then echo "P0-04: all checks passed"; else echo "P0-04: FAILED"; fi
exit "$fail"
