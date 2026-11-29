#!/usr/bin/env bash
# P0-07a, the API contract and the mock engine: the shared package's tests pass (every recorded
# example parses, an unknown key is rejected, the three example levels render to LevelViews with
# nothing of the answer key in them); the mock engine starts on a test port and every route of
# the route table answers with a body its schema accepts; a WebSocket client receives a replayed
# script's events in order; SIGTERM ends the mock with exit 0 and leaves no process; the tree
# type-checks, lints and is formatted; the two earlier checks still pass.
# It starts one process, the mock, on 127.0.0.1, and stops it by its own pid. It never calls
# the container runtime. One line per thing verified; exit 0 means all hold.
set -u

self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$0")/../.." || exit 1

log="$(mktemp "${TMPDIR:-/tmp}/dnr-p0-07a.XXXXXX")" || exit 1
mocklog="$(mktemp "${TMPDIR:-/tmp}/dnr-p0-07a-mock.XXXXXX")" || exit 1
mock_pid=""
wrapper_pid=""

# Whatever happens, the mock does not outlive this script: it is ended by its own pid.
cleanup() {
  if [ -n "$mock_pid" ] && kill -0 "$mock_pid" 2>/dev/null; then
    kill -TERM "$mock_pid" 2>/dev/null
    sleep 1
    kill -KILL "$mock_pid" 2>/dev/null
  fi
  rm -f "$log" "$mocklog"
}
trap cleanup EXIT

fail() {
  echo "FAIL  $1"
  if [ -s "$log" ]; then
    echo "---- last lines of its output ----"
    tail -n 40 "$log"
  fi
  echo "P0-07a: FAIL"
  exit 1
}

# step <label> <command...>: run it quietly; show its output only if it fails.
step() {
  label="$1"
  shift
  if "$@" >"$log" 2>&1; then
    echo "ok    $label"
  else
    fail "$label"
  fi
}

# passed <text>: how many tests whose name holds <text> the verbose report in $log lists.
# A failed run never gets this far, so every line counted here is a test that passed.
passed() {
  grep -c -- "$1" "$log"
}

# port_free <port>: true when nothing listens on 127.0.0.1:<port>.
port_free() {
  node -e '
    const server = require("node:net").createServer();
    server.once("error", () => process.exit(1));
    server.listen(Number(process.argv[1]), "127.0.0.1", () => server.close());
  ' "$1" >/dev/null 2>&1
}

echo "P0-07a: API contract and mock engine (node $(node --version), pnpm $(pnpm --version))"

# 1. The tests. The verbose report names every test, so the ones the spec asks for are counted
#    by name: a test that was deleted or renamed away fails this check instead of passing it.
step "1  pnpm --filter @dnr/shared test" pnpm --filter @dnr/shared test --reporter=verbose
total="$(sed -n 's/^ *Tests  *\([0-9][0-9]*\) passed.*/\1/p' "$log" | head -n 1)"

parsed="$(passed 'every recorded example fits its schema > .* parses, and parsing changes nothing')"
for fixture in 'GAME_STATE_FRESH' 'LEVEL_VIEW_FIXTURES ch2-09-' 'LEVEL_VIEW_FIXTURES ch4-01-' \
  'LEVEL_VIEW_FIXTURES ch6-02-' 'VERDICT_WRONG' 'VERDICT_WORKS_BUT_WRONG' 'VERDICT_RIGHT' \
  'WORLD_BUSY' 'EVENT_SCRIPTS first-run' 'EVENT_SCRIPTS oom-restart' 'EVENT_SCRIPTS compose-up'; do
  # The report shortens a long name in the middle, so only its start is matched.
  if [ "$(passed "fits its schema > $fixture.* parses")" -ne 1 ]; then
    fail "1  no passing test that the fixture $fixture parses with its schema"
  fi
done
if [ "$(passed 'the busy yard > has 12 containers, 4 networks and 6 volumes')" -ne 1 ]; then
  fail "1  the test that the world fixture has 12 containers, 4 networks and 6 volumes did not run"
fi
if [ "$(passed 'works, but wrong: every check passed, the level.s antipattern fired, with a proof')" -ne 1 ]; then
  fail "1  the test that the works-but-wrong fixture carries a proof did not run"
fi
echo "ok    1  every fixture parses with its schema: $parsed recorded examples, the 11 the spec names among them"

strict="$(passed 'an unknown key is rejected > .*: at the top and at every object inside it')"
if [ "$strict" -ne "$parsed" ] || [ "$parsed" -lt 20 ]; then
  fail "1  the unknown-key test ran for $strict examples, not for all $parsed"
fi
echo "ok    1  an unknown key is rejected, at the top and at every object inside, in all $strict"

if [ "$(passed 'the recorded fixtures are what the loader gives for levels/_examples today')" -ne 1 ]; then
  fail "1  the test that holds the recorded LevelViews to the real loader did not run"
fi
if [ "$(passed 'the three example levels as LevelViews > ch.* renders to a valid LevelView')" -ne 3 ]; then
  fail "1  the three example levels must each render to a valid LevelView"
fi
if [ "$(passed 'the three example levels as LevelViews > ch.* has no verify and no solution text in it')" -ne 3 ]; then
  fail "1  the three example levels must each be tested for verify and solution text"
fi
echo "ok    1  the three example levels render to valid LevelViews, with no verify or solution text (${total:-?} tests in all)"

# 2 and 3. The mock, started the way a person starts it, on the first free test port.
if ! grep -q '"mock:engine": "node --conditions=dnr-source --import tsx engine/mock/server.ts"' package.json; then
  fail "2  package.json has no mock:engine script"
fi
port=""
for candidate in 24301 24302 24303 24304 24305 24306 24307 24308 24309; do
  if port_free "$candidate"; then
    port="$candidate"
    break
  fi
done
if [ -z "$port" ]; then
  fail "2  no free port from 24301 to 24309 on 127.0.0.1"
fi

pnpm --silent mock:engine --port "$port" >"$mocklog" 2>&1 &
wrapper_pid=$!
tries=0
while ! grep -q '"msg":"listening"' "$mocklog"; do
  tries=$((tries + 1))
  if [ "$tries" -gt 150 ] || ! kill -0 "$wrapper_pid" 2>/dev/null; then
    cp "$mocklog" "$log"
    fail "2  pnpm mock:engine did not start listening on port $port"
  fi
  sleep 0.2
done
mock_pid="$(sed -n 's/.*"pid":\([0-9][0-9]*\).*/\1/p' "$mocklog" | head -n 1)"
if [ -z "$mock_pid" ] || ! grep -q "\"url\":\"http://127.0.0.1:$port\"" "$mocklog"; then
  cp "$mocklog" "$log"
  fail "2  the mock did not say its pid and that it listens on 127.0.0.1:$port"
fi
echo "ok    2  pnpm mock:engine listens on 127.0.0.1:$port (pid $mock_pid)"

# The probe prints its own "ok" lines: one for each group of routes, one for each script.
if node --conditions=dnr-source --import tsx engine/mock/probe.ts \
  --url "http://127.0.0.1:$port" >"$log" 2>&1; then
  cat "$log"
else
  grep '^ok ' "$log"
  fail "2  the walk over the mock's routes and WebSocket"
fi
if [ "$(grep -c '^ok    3  .* events in order and .* worlds, each valid' "$log")" -ne 3 ]; then
  fail "3  the three scripts must each be replayed and received in order"
fi

# 4. SIGTERM, to the mock's own pid. The wrapper passes the mock's exit status on.
kill -TERM "$mock_pid"
wait "$wrapper_pid"
code=$?
cp "$mocklog" "$log"
if [ "$code" -ne 0 ]; then
  fail "4  the mock exited $code after SIGTERM, not 0"
fi
if [ "$(tail -n 1 "$mocklog")" != '{"msg":"stopped","signal":"SIGTERM"}' ]; then
  fail "4  the mock's last line must say it stopped on SIGTERM"
fi
if kill -0 "$mock_pid" 2>/dev/null; then
  fail "4  process $mock_pid is still there after SIGTERM"
fi
if ! port_free "$port"; then
  fail "4  something still listens on 127.0.0.1:$port"
fi
echo "ok    4  SIGTERM ends the mock with exit 0; pid $mock_pid is gone and port $port is free"
mock_pid=""
: >"$log"

# 5. The whole tree. The mock sits outside the engine's own tsconfig, so it is checked by itself.
step "5  pnpm typecheck" pnpm typecheck
step "5  the mock type-checks (tsc -p engine/mock/tsconfig.json)" pnpm exec tsc -p engine/mock/tsconfig.json
step "5  pnpm lint" pnpm lint
step "5  pnpm format:check" pnpm format:check
step "5  scripts/check/P0-01.sh still passes" /bin/bash scripts/check/P0-01.sh
step "5  scripts/check/P0-06.sh still passes" /bin/bash scripts/check/P0-06.sh

# Extra: neither this script nor the mock calls the container runtime, and the mock has no way
# to: it imports no client for it and starts no process. The runtime's name is put together
# from two halves so that this line does not match itself.
word="dock"
word="${word}er"
: >"$log"
if grep -in "$word" "$self" >"$log" 2>&1; then
  fail "+  this script mentions $word"
fi
if grep -n -E "${word}ode|child_process|execFile|spawn\(" engine/mock/*.ts >"$log" 2>&1; then
  fail "+  the mock engine must not be able to reach $word"
fi
echo "ok    +  this script contains no $word call, and the mock imports no $word client and starts no process"

echo "P0-07a: PASS"
