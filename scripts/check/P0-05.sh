#!/usr/bin/env bash
# P0-05: the design brief has the shape the UI task builds from.
# Static: reads one Markdown file and starts nothing (no daemon, no server, no network).
# Plain bash 3.2 and POSIX awk, so it runs the same on macOS, Linux and WSL.
set -u
cd "$(dirname "$0")/../.." || exit 1
F=docs/design/EXPERIENCE.md
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }

[ -f "$F" ] || { echo "FAIL  $F is missing"; exit 1; }

# Lines of $F between the heading matching $1 and the next heading matching $2.
# The patterns use [.] and not a backslash: awk -v reads backslashes its own way, and awks differ.
between() {
  awk -v a="$1" -v b="$2" '$0 ~ a {on=1; next} on && $0 ~ b {on=0} on {print}' "$F"
}

# --- 1. the nine sections -------------------------------------------------------------------
while IFS='|' read -r n word; do
  [ -n "$n" ] || continue
  if grep -q -i "^## $n\. .*$word" "$F"; then ok "section $n ($word)"; else bad "section $n ($word) is missing"; fi
done <<'EOF'
1|principles
2|tokens
3|type
4|components
5|screens
6|live yard map
7|wrong-shell
8|limits
9|copy rules
EOF

# --- 2. principles: five at most, each with what it rules out --------------------------------
p=$(between '^## 1[.] ' '^## 2[.] ' | grep -c '^[0-9]\. \*\*')
r=$(between '^## 1[.] ' '^## 2[.] ' | grep -c 'Rules out')
if [ "$p" -ge 1 ] && [ "$p" -le 5 ]; then ok "$p principles (five at most)"; else bad "$p principles, need 1 to 5"; fi
if [ "$r" -eq "$p" ]; then ok "every principle says what it rules out"; else bad "$r of $p principles say what they rule out"; fi

# --- 3. colours: every printed contrast ratio is recomputed from its two hex values -----------
# A colour row looks like: | `token` | `#RRGGBB` | `token` | `#RRGGBB` | 12.34:1 | 4.5:1 | use |
summary=$(awk '
function hv(c) { return index("0123456789ABCDEF", toupper(c)) - 1 }
function ch(h, i,   v) {
  v = (hv(substr(h, i, 1)) * 16 + hv(substr(h, i + 1, 1))) / 255
  if (v <= 0.04045) return v / 12.92
  return exp(2.4 * log((v + 0.055) / 1.055))
}
function lum(h) { return 0.2126 * ch(h, 2) + 0.7152 * ch(h, 4) + 0.0722 * ch(h, 6) }
function clean(s) { gsub(/[` ]/, "", s); return s }
function ishex(h) { return (length(h) == 7 && h ~ /^#[0-9A-Fa-f]+$/) }
BEGIN { FS = "|"; rows = 0; colours = 0; text = 0; wrong = 0 }
/^\| `[a-z0-9-]+` \| `#/ {
  fg = clean($3); bg = clean($5); stated = clean($6); min = clean($7)
  if (!ishex(fg) || !ishex(bg) || stated !~ /^[0-9]+\.[0-9][0-9]:1$/) {
    printf "FAIL  line %d is not a readable colour row\n", NR; wrong++; next
  }
  sub(/:1$/, "", stated)
  a = lum(fg); b = lum(bg); if (a < b) { t = a; a = b; b = t }
  ratio = (a + 0.05) / (b + 0.05)
  d = ratio - stated; if (d < 0) d = -d
  rows++
  if (!(fg in seen)) { seen[fg] = 1; colours++ }
  if (d > 0.011) {
    printf "FAIL  line %d: %s on %s is %.2f:1, the brief says %s:1\n", NR, fg, bg, ratio, stated; wrong++
  }
  if (min != "none") {
    m = min; sub(/:1$/, "", m)
    if (m + 0 >= 4.5) text++
    if (ratio < m + 0) {
      printf "FAIL  line %d: %s on %s is %.2f:1, below its minimum of %s\n", NR, fg, bg, ratio, min; wrong++
    }
  }
}
END { printf "SUMMARY %d %d %d %d\n", rows, colours, text, wrong }
' "$F")
printf '%s\n' "$summary" | grep '^FAIL' && fail=1
set -- $(printf '%s\n' "$summary" | grep '^SUMMARY')
rows=${2:-0}; colours=${3:-0}; textrows=${4:-0}; wrong=${5:-1}
if [ "$wrong" -eq 0 ] && [ "$rows" -gt 0 ]; then
  ok "$rows colour pairs: every printed ratio matches its hex values and meets its minimum"
else
  bad "$wrong colour rows are wrong (of $rows)"
fi
if [ "$colours" -ge 12 ]; then ok "$colours different hex colours carry a contrast figure (12 needed)"; else bad "$colours hex colours with a contrast figure, need 12"; fi
if [ "$textrows" -ge 12 ]; then ok "$textrows text pairs are held to WCAG AA (4.5:1) or better"; else bad "only $textrows text pairs with an AA minimum"; fi
if grep -q -i 'night platform' "$F" && grep -q -i 'day platform' "$F"; then ok "says night platform or day platform"; else bad "does not choose between the night and the day platform"; fi
for t in 'Type scale' 'Spacing' 'Radii' 'shadows' 'Motion' 'cubic-bezier'; do
  if between '^## 2[.] ' '^## 3[.] ' | grep -q "$t"; then ok "tokens cover: $t"; else bad "tokens do not cover: $t"; fi
done

# --- 4. type ----------------------------------------------------------------------------------
if between '^## 3[.] ' '^## 4[.] ' | grep -q 'SIL Open Font License'; then ok "type names a licence"; else bad "type names no licence"; fi
if between '^## 3[.] ' '^## 4[.] ' | grep -q 'Roman script only'; then ok "type says Roman script only"; else bad "type does not say Roman script only"; fi

# --- 5. components ----------------------------------------------------------------------------
while IFS= read -r c; do
  [ -n "$c" ] || continue
  if between '^## 4[.] ' '^## 5[.] ' | grep -i '^### 4\.' | grep -q -i "$c"; then ok "component: $c"; else bad "component missing: $c"; fi
done <<'EOF'
station board
departure board row
ticket stub
chat thread and message
brainstorm choice
teach panel
copy button
task list
hint drawer
verdict
check list
ideal-answer diff
checklist item
impact log row
toast
EOF
st=$(between '^## 4[.] ' '^## 5[.] ' | grep -E -i -c '^\| ([a-z ]* )?state \|')
if [ "$st" -ge 10 ]; then ok "$st state tables in the components"; else bad "only $st state tables in the components"; fi

# --- 6. screens, each with a wireframe and empty, loading and error states ---------------------
w=$(grep -c '^\*\*Wireframe W[0-9][0-9]*: ' "$F")
if [ "$w" -ge 8 ]; then ok "$w text wireframes (8 needed)"; else bad "$w text wireframes, need 8"; fi
drawn=$(awk '
/^\*\*Wireframe W[0-9]+: / { want = 1; next }
want && /^$/ { next }
want { if ($0 ~ /^```/) n++; want = 0 }
END { print n + 0 }' "$F")
if [ "$drawn" -eq "$w" ]; then ok "every wireframe is a fenced text drawing"; else bad "$drawn of $w wireframes are followed by a text drawing"; fi
fences=$(grep -c '^```' "$F")
if [ $((fences % 2)) -eq 0 ]; then ok "code fences are balanced"; else bad "a code fence is not closed"; fi

states=0
while IFS='|' read -r n word; do
  [ -n "$n" ] || continue
  body=$(awk -v a="^### 5[.]$n " '$0 ~ a {on=1; print; next} on && /^### 5\.|^## / {on=0} on {print}' "$F")
  if printf '%s\n' "$body" | head -n 1 | grep -q -i "$word"; then ok "screen 5.$n: $word"; else bad "screen 5.$n ($word) is missing"; fi
  for s in empty loading error; do
    if printf '%s\n' "$body" | grep -q -i "$s"; then states=$((states + 1)); else bad "screen 5.$n ($word) has no $s state"; fi
  done
done <<'EOF'
1|first five minutes
2|route map
3|level view
4|live yard map
5|layer cake
6|impact log
7|portfolio
8|settings
EOF
if [ "$states" -eq 24 ]; then ok "all eight screens have empty, loading and error states"; else bad "$states of 24 screen states found"; fi
if grep -q '\*\*chat\*\*, \*\*what exists\*\*, \*\*brainstorm\*\*, \*\*teach\*\*, \*\*build\*\*, \*\*verify\*\*, \*\*the ideal way\*\*' "$F"; then
  ok "the seven beats are named in order"
else
  bad "the seven beats are not named in order"
fi

# --- 7. the live yard map: the event table -----------------------------------------------------
ev=$(between '^## 6[.] ' '^## 7[.] ' | grep -E -c '^\| `(container|network|volume|image) [a-z_]+`')
if [ "$ev" -ge 12 ]; then ok "the event table has $ev rows (12 needed)"; else bad "the event table has $ev rows, need 12"; fi
short=$(between '^## 6[.] ' '^## 7[.] ' | grep -E '^\| `(container|network|volume|image) [a-z_]+`' | awk -F'|' 'NF < 6 {n++} END {print n + 0}')
if [ "$short" -eq 0 ]; then ok "every event row says what is seen and for how long"; else bad "$short event rows are missing a column"; fi
while IFS= read -r e; do
  [ -n "$e" ] || continue
  if between '^## 6[.] ' '^## 7[.] ' | grep -q "^| \`$e\`"; then ok "event: $e"; else bad "event missing from the table: $e"; fi
done <<'EOF'
container create
container start
container die
container health_status
container oom
container kill
container destroy
network connect
network disconnect
volume create
volume mount
image pull
image tag
EOF
while IFS= read -r thing; do
  [ -n "$thing" ] || continue
  if between '^## 6[.] ' '^## 7[.] ' | grep -q "^| $thing"; then ok "drawn: $thing"; else bad "the map does not say how this is drawn: $thing"; fi
done <<'EOF'
Container
Image
Network
Volume
Published port
Health state
Restart
Memory limit
EOF
if between '^## 6[.] ' '^## 7[.] ' | grep -q '12 containers, 4 networks'; then ok "the map is sized for 12 containers, 4 networks and 6 volumes"; else bad "no sizing for 12 containers, 4 networks and 6 volumes"; fi

# --- 8. verdicts, the wrong shell, limits, copy rules -------------------------------------------
if grep -q '\*\*Wrong\*\*' "$F"; then ok "verdict name: Wrong"; else bad "verdict name missing: Wrong"; fi
if grep -q '\*\*Works, but wrong\*\*' "$F"; then ok "verdict name: Works, but wrong"; else bad "verdict name missing: Works, but wrong"; fi
if grep -q '\*\*Right\*\*' "$F"; then ok "verdict name: Right"; else bad "verdict name missing: Right"; fi

if between '^## 7[.] ' '^## 8[.] ' | grep -q '(dnr)'; then ok "the wrong-shell case points at the (dnr) prompt"; else bad "the wrong-shell case does not mention the (dnr) prompt"; fi

while IFS= read -r l; do
  [ -n "$l" ] || continue
  if between '^## 8[.] ' '^## 9[.] ' | grep -q -i "$l"; then ok "limits: $l"; else bad "limits do not cover: $l"; fi
done <<'EOF'
1024 px
keyboard
reduced motion
gzipped
no animation library
video
300 KB
EOF

ex=$(between '^## 9[.] ' '^## 10[.] ' | grep -E -c '^\| [0-9]+ \| (Interface|Story) \|')
if [ "$ex" -ge 10 ]; then ok "$ex example strings (10 needed)"; else bad "$ex example strings, need 10"; fi
for k in Interface Story; do
  if between '^## 9[.] ' '^## 10[.] ' | grep -q "^| [0-9][0-9]* | $k |"; then ok "example strings include: $k"; else bad "no example string of kind: $k"; fi
done

# --- 9. Roman script only, no emoji, no real operator ------------------------------------------
# Printable ASCII and newlines only: that rules out Devanagari, every other script and every emoji.
if LC_ALL=C grep -q '[^ -~]' "$F"; then
  bad "a byte outside printable ASCII (the brief is Roman script only, no emoji, no tabs):"
  LC_ALL=C grep -n '[^ -~]' "$F" | head -n 5
else
  ok "plain ASCII: Roman script only, no emoji"
fi
for b in 'IRCTC' 'Indian Railways' 'Vande Bharat' 'Rajdhani' 'Shatabdi' 'Duronto' 'redBus' 'MakeMyTrip' 'Paytm'; do
  if grep -q -i "$b" "$F"; then bad "names the real operator or brand: $b"; else ok "does not name $b"; fi
done

[ "$fail" -eq 0 ] && echo "P0-05: all checks passed" || echo "P0-05: FAILED"
exit "$fail"
