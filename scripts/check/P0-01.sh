#!/usr/bin/env bash
# P0-01, the repo skeleton: from the lockfile alone the workspace installs, builds, type-checks,
# lints, is formatted and passes its tests, and no ignore rule hides a source file.
# It starts no container and no server. Prints one line per thing verified; exit 0 means all hold.
set -u

self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$0")/../.." || exit 1

log="$(mktemp "${TMPDIR:-/tmp}/dnr-p0-01.XXXXXX")" || exit 1
trap 'rm -f "$log"' EXIT

fail() {
  echo "FAIL  $1"
  if [ -s "$log" ]; then
    echo "---- last lines of its output ----"
    tail -n 40 "$log"
  fi
  echo "P0-01: FAIL"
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

echo "P0-01: repo skeleton (node $(node --version), pnpm $(pnpm --version))"

# 1. The lockfile is complete and in step with every package.json.
step "1  pnpm install --frozen-lockfile" pnpm install --frozen-lockfile

# 2. The five commands, in the order the spec gives. Old build output is removed first so that
#    nothing below can pass on files left by an earlier run.
rm -rf shared/dist engine/dist ui/dist
step "2  pnpm build" pnpm build
step "2  pnpm typecheck" pnpm typecheck
step "2  pnpm lint" pnpm lint
step "2  pnpm format:check" pnpm format:check
step "2  pnpm test" pnpm test

# 3. The page was built.
: >"$log"
if [ -f ui/dist/index.html ]; then
  echo "ok    3  ui/dist/index.html exists after the build"
else
  fail "3  ui/dist/index.html is missing after the build"
fi

# 4. Nothing in a source or test folder is ignored by git, now or later. The .gitignore this
#    repo started from ignores bare names such as "logs", "out" and "*.log" anywhere in the tree;
#    the second loop asks git about files that do not exist yet but one day might.
folders="shared/src shared/test engine/src engine/test ui/src ui/test"
if ! git rev-parse --is-inside-work-tree >"$log" 2>&1; then
  fail "4  not a git checkout, so the ignore rules cannot be read"
fi
# shellcheck disable=SC2086
git status --ignored --short -- $folders | grep '^!!' >"$log" 2>&1
if [ -s "$log" ]; then
  fail "4  git ignores files in a source folder"
fi
for folder in $folders; do
  for name in logs/a.ts out/a.ts dist/a.ts coverage/a.ts a.log .env; do
    if git check-ignore -q "$folder/$name"; then
      echo "$folder/$name would be ignored; see the end of .gitignore" >"$log"
      fail "4  an ignore rule would hide a future source file"
    fi
  done
done
echo "ok    4  git ignores nothing under shared/, engine/ or ui/ src and test, and would not"

# 5. This script never calls the container runtime. Its name is put together from two halves so
#    that this line does not match itself.
word="dock"
word="${word}er"
if grep -in "$word" "$self" >"$log" 2>&1; then
  fail "5  this script mentions $word"
fi
echo "ok    5  this script contains no $word call"

# Extra, not in the spec: at run time (no custom condition) Node resolves @dnr/shared through the
# workspace link to its build output. This is what the built engine will do inside its image.
step "+  plain node resolves @dnr/shared to shared/dist" \
  node --input-type=module -e '
    import { createRequire } from "node:module";
    import { pathToFileURL } from "node:url";
    const fromEngine = createRequire(pathToFileURL(process.cwd() + "/engine/package.json"));
    const file = fromEngine.resolve("@dnr/shared");
    if (!file.endsWith("/shared/dist/index.js")) throw new Error("resolved to " + file);
    const shared = await import(pathToFileURL(file).href);
    if (shared.GAME_ID !== "dnr") throw new Error("GAME_ID is " + shared.GAME_ID);
  '

echo "P0-01: PASS"
