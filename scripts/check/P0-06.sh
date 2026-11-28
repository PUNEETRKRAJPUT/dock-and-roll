#!/usr/bin/env bash
# P0-06, the level format: the shared package's tests pass (the three example levels validate,
# and each invalid fixture fails with the message and the line it says it must), the command
# line tool exits 0 on the examples and 1 on the invalid fixtures, and the tree type-checks and
# lints. It starts no container and no server. One line per thing verified; exit 0 means all hold.
set -u

self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$0")/../.." || exit 1

log="$(mktemp "${TMPDIR:-/tmp}/dnr-p0-06.XXXXXX")" || exit 1
trap 'rm -f "$log"' EXIT

fail() {
  echo "FAIL  $1"
  if [ -s "$log" ]; then
    echo "---- last lines of its output ----"
    tail -n 40 "$log"
  fi
  echo "P0-06: FAIL"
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

examples="levels/_examples"
invalid="shared/test/level/fixtures/invalid"

echo "P0-06: level schema, loader, validator (node $(node --version), pnpm $(pnpm --version))"

# 1. The tests. The verbose report names every test, so the ones the spec asks for are counted
#    by name: a test that was deleted or renamed away fails this check instead of passing it.
step "1  pnpm --filter @dnr/shared test" pnpm --filter @dnr/shared test --reporter=verbose
total="$(sed -n 's/^ *Tests  *\([0-9][0-9]*\) passed.*/\1/p' "$log" | head -n 1)"
if [ "$(passed 'the three example levels > they validate')" -ne 1 ]; then
  fail "1  the test that the three example levels validate did not run"
fi
for mode in terminal file decision; do
  if [ "$(passed "the three example levels > the $mode one")" -ne 1 ]; then
    fail "1  the test of the $mode example did not run"
  fi
done
echo "ok    1  the three example levels validate: a terminal, a file and a decision level"
for fault in 'an unknown key' 'a latest image' 'a bad id' 'an unknown cast member' \
  'a missing fail' 'a port out of range' 'a bad name prefix' 'an unknown template variable' \
  'an antipattern without a solution' 'an absolute drill time' 'a missing docs link' \
  'a level not listed in its chapter' 'a duplicate id' 'a wrong Compose project'; do
  if [ "$(passed "> $fault fails with the expected message and a line number")" -ne 1 ]; then
    fail "1  no passing test for the invalid fixture: $fault"
  fi
done
if [ "$(passed 'every fault is reported with its file, its line and its sentence')" -ne 1 ]; then
  fail "1  the test that holds every fixture to its expect comments did not run"
fi
faults="$(grep -r -o '# expect: ' "$invalid" | wc -l | tr -d ' ')"
files="$(grep -r -l '# expect: ' "$invalid" | wc -l | tr -d ' ')"
if [ "$files" -lt 14 ]; then
  fail "1  only $files invalid fixtures carry an expect comment; the spec asks for 14"
fi
echo "ok    1  the 14 invalid fixtures the spec names each fail with their message and line"
echo "ok    1  $faults expected faults in $files fixture files all match, and nothing else is reported (${total:-?} tests in all)"

# 2. The command line tool, as a level writer runs it.
step "2  pnpm levels:validate $examples exits 0" pnpm --silent levels:validate "$examples"
summary="$(grep -c '^levels:validate: .* is valid: 3 chapters, 3 levels, 11 cast members' "$log")"
if [ "$summary" -ne 1 ] || [ "$(wc -l <"$log" | tr -d ' ')" -ne 1 ]; then
  fail "2  on success it must print one summary line"
fi
echo "ok    2  and prints one line: $(cat "$log")"

pnpm --silent levels:validate "$invalid" >"$log" 2>&1
code=$?
if [ "$code" -ne 1 ]; then
  fail "2  pnpm levels:validate $invalid exited $code, not 1"
fi
lines="$(grep -c "^$invalid/.*:[0-9][0-9]*: " "$log")"
if [ "$lines" -lt 14 ]; then
  fail "2  it reported only $lines problems as file:line: message"
fi
echo "ok    2  pnpm levels:validate $invalid exits 1 with $lines lines of file:line: message"

# 3. The whole tree still type-checks and lints.
step "3  pnpm typecheck" pnpm typecheck
step "3  pnpm lint" pnpm lint

# Extra, not in the spec. P0-01's check covers the format of the whole tree, so say it here too.
step "+  pnpm format:check" pnpm format:check

# Extra: this script never calls the container runtime. Its name is put together from two
# halves so that this line does not match itself.
word="dock"
word="${word}er"
: >"$log"
if grep -in "$word" "$self" >"$log" 2>&1; then
  fail "+  this script mentions $word"
fi
echo "ok    +  this script contains no $word call"

echo "P0-06: PASS"
