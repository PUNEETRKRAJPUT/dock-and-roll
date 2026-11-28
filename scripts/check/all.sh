#!/usr/bin/env bash
# Runs the check of every task that docs/BUILD.md marks "done" and prints one line for each.
# Exit 0 only if none of them fails. Believe this script over the board.
#
#   scripts/check/all.sh               every done task, one after another
#   scripts/check/all.sh --no-docker   leave out tasks whose "runs Docker" cell says yes
#                                      (for when another agent has Docker, or it is not running)
#   DNR_BOARD=<file> scripts/check/all.sh    read another board (used to test this script)
#
# A row is done when its status cell starts with the word "done". Its check is the file its
# "check" cell names (check/<id>.sh), or scripts/check/<id>.sh when the table has no such cell.
#   PASS / FAIL    the check ran
#   FAIL           also when the board names a check file that does not exist
#   SKIP           left out by --no-docker
#   NOCHECK        done on the board, but no check is named and none exists: nothing was proved
set -u

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
board="${DNR_BOARD:-$root/docs/BUILD.md}"

skip_docker=0
for arg in "$@"; do
  case "$arg" in
    --no-docker) skip_docker=1 ;;
    *)
      echo "all.sh: unknown argument: $arg (the only option is --no-docker)" >&2
      exit 2
      ;;
  esac
done

if [ ! -f "$board" ]; then
  echo "all.sh: no board at $board" >&2
  exit 2
fi

work="$(mktemp -d "${TMPDIR:-/tmp}/dnr-check-all.XXXXXX")" || exit 2
trap 'rm -rf "$work"' EXIT

# One line per done row: <id> <check file named by the row, or "-"> <yes|no: runs Docker>.
# The columns are found by their header, so each table on the board may have its own shape.
awk -F'[|]' '
  !/^[ \t]*\|/ { status = 0; check = 0; uses = 0; next }
  {
    for (i = 1; i <= NF; i++) {
      cell[i] = $i
      gsub(/^[ \t]+|[ \t]+$/, "", cell[i])
      gsub(/[*`]/, "", cell[i])
    }
    if (cell[2] ~ /^:?-+:?$/) next
    header = 0
    for (i = 2; i < NF; i++) if (tolower(cell[i]) == "status") { status = i; header = 1 }
    if (header) {
      check = 0; uses = 0
      for (i = 2; i < NF; i++) {
        if (tolower(cell[i]) == "check") check = i
        if (tolower(cell[i]) ~ /^runs /) uses = i
      }
      next
    }
    if (!status) next
    if (cell[status] != "done" && cell[status] !~ /^done[^A-Za-z0-9_-]/) next
    id = cell[2]
    named = "-"
    if (check && cell[check] ~ /^check\/[A-Za-z0-9._-]+\.sh$/) named = cell[check]
    # A row such as "C4 to C14, CF" is several tasks: it cannot have one check file.
    if (id !~ /^[A-Za-z0-9][A-Za-z0-9._-]*$/) { gsub(/[^A-Za-z0-9._-]+/, "_", id); named = "?" }
    docker = "no"
    if (uses && tolower(cell[uses]) ~ /yes/) docker = "yes"
    print id, named, docker
  }
' "$board" >"$work/done"

passed=0
failed=0
skipped=0
unproved=0

# The list is read on descriptor 3 and every check gets an empty stdin, so a check that reads
# its input cannot swallow the rest of the list.
while read -r id named docker <&3; do
  if [ "$named" = "?" ]; then
    echo "NOCHECK  $id  done on the board, but the row is not a single task id"
    unproved=$((unproved + 1))
    continue
  fi
  if [ "$named" != "-" ]; then
    script="$root/scripts/$named"
  else
    script="$root/scripts/check/$id.sh"
  fi

  if [ ! -f "$script" ]; then
    if [ "$named" != "-" ]; then
      echo "FAIL     $id  the board names scripts/$named, which does not exist"
      failed=$((failed + 1))
    else
      echo "NOCHECK  $id  done on the board, but there is no scripts/check/$id.sh"
      unproved=$((unproved + 1))
    fi
    continue
  fi

  if [ "$skip_docker" -eq 1 ] && [ "$docker" = "yes" ]; then
    echo "SKIP     $id  runs Docker (--no-docker)"
    skipped=$((skipped + 1))
    continue
  fi

  out="$work/$id.log"
  started=$SECONDS
  (cd "$root" && bash "$script") </dev/null >"$out" 2>&1
  code=$?
  took=$((SECONDS - started))
  if [ "$code" -eq 0 ]; then
    echo "PASS     $id  (${took}s)"
    passed=$((passed + 1))
  else
    echo "FAIL     $id  (exit $code, ${took}s); the last lines of its output:"
    tail -n 30 "$out" | while IFS= read -r line; do echo "           $line"; done
    failed=$((failed + 1))
  fi
done 3<"$work/done"

echo "all.sh: $passed passed, $failed failed, $skipped skipped, $unproved done without a check"
if [ "$failed" -ne 0 ]; then
  exit 1
fi
exit 0
