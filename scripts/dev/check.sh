#!/usr/bin/env bash
# The quick gate to run while working: typecheck, lint and the format check, in one command.
# All three always run, so one pass shows everything that is wrong. Exit 0 only if all pass.
# It does not build and does not run tests: `pnpm test` does that, and neither needs a build.
set -u
cd "$(dirname "$0")/../.." || exit 1

failed=""
run() {
  echo "== pnpm $1"
  if ! pnpm "$1"; then
    failed="$failed $1"
  fi
}

run typecheck
run lint
run format:check

if [ -n "$failed" ]; then
  echo "check.sh: FAILED:$failed"
  case "$failed" in
    *format:check*) echo "check.sh: 'pnpm format' rewrites the files Prettier names above." ;;
  esac
  exit 1
fi
echo "check.sh: typecheck, lint and format all pass"
