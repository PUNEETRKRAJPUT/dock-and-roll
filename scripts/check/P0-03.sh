#!/usr/bin/env bash
# P0-03: the fiction bible has the shape level writers rely on. Static: reads one file, runs nothing.
set -u
cd "$(dirname "$0")/../.." || exit 1
F=docs/fiction.md
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }

[ -f "$F" ] || { echo "FAIL  $F is missing"; exit 1; }

for n in 1 2 3 4 5 6 7 8 9; do
  if grep -q "^## $n\. " "$F"; then ok "section $n exists"; else bad "section $n is missing"; fi
done

for s in search-api fare-service payment-mock ticket-worker web Postgres Redis; do
  if grep -q "$s" "$F"; then ok "names $s"; else bad "does not name $s"; fi
done

count_between() { # lines matching $3 between the headings matching $1 and $2
  awk -v a="$1" -v b="$2" -v p="$3" '$0 ~ a {on=1; next} $0 ~ b {on=0} on && $0 ~ p {n++} END {print n+0}' "$F"
}

cast=$(count_between '^## 3\. ' '^## 4\. ' '^\| [A-Z]')
# the table header is one of those rows
if [ "$cast" -ge 11 ]; then ok "cast table has $((cast - 1)) people"; else bad "cast table has too few rows ($cast)"; fi

cal=$(count_between '^## 4\. ' '^## 5\. ' '^\| C[0-9]')
if [ "$cal" -ge 12 ]; then ok "calendar has $cal moments"; else bad "calendar has $cal moments, need 12"; fi

stops=$(grep -c -E '^- \*\*(Ch [0-9]+|Finale) - ' "$F")
if [ "$stops" -eq 16 ]; then ok "route map has 16 stops"; else bad "route map has $stops stops, need 16"; fi

pairs=$(count_between '^## 6\. ' '^## 7\. ' '^\| ')
if [ "$pairs" -ge 22 ]; then ok "railway word table has $((pairs - 2)) pairs"; else bad "railway word table is too short ($pairs rows)"; fi

threads=$(grep -c '^\*\*Sample [0-9]' "$F")
if [ "$threads" -ge 3 ]; then ok "$threads sample threads"; else bad "$threads sample threads, need 3"; fi

for b in IRCTC redBus MakeMyTrip Paytm Razorpay ixigo ConfirmTkt RailYatri Abhibus; do
  if grep -q -i "$b" "$F"; then bad "names the real brand $b"; else ok "does not name $b"; fi
done

# Devanagari is U+0900 to U+097F: in UTF-8 every such character starts with the bytes E0 A4 or E0 A5.
if LC_ALL=C grep -q -e $'\xe0\xa4' -e $'\xe0\xa5' "$F"; then
  bad "contains Devanagari; the style guide says Roman script only"
else
  ok "no Devanagari"
fi

[ "$fail" -eq 0 ] && echo "P0-03: all checks passed" || echo "P0-03: FAILED"
exit "$fail"
