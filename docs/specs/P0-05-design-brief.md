# P0-05: design brief

**Goal.** `docs/design/EXPERIENCE.md`: the visual language and every screen of the game, specific
enough that the UI task can build from it without design decisions left open. No code.

**Runs Docker: no.** Files you own: `docs/design/EXPERIENCE.md`, `scripts/check/P0-05.sh`,
`docs/handoffs/P0-05.md`. If your session lists a skill named `ui-ux-pro-max`, load it and use it.

Read first: `CLAUDE.md`, `docs/PLAN.md` sections 1, 2, 4 and 6, `docs/fiction.md` if it exists.

## The idea to design
The learner types real Docker commands in their own terminal; the browser page beside it tells the
story, sets the task, and **draws what Docker is doing**, live, from the daemon's event stream.
Visual world: the Indian railway platform. Yellow station name boards, dot-matrix departure boards,
card ticket stubs, reservation charts, coach numbers, signals. A learner in North India should feel
at home on first sight; nothing should look like a generic developer dashboard. No real railway
logos or liveries of real operators.

## Must contain
1. **Principles**, five at most, each with what it rules out.
2. **Tokens**: colours as hex with contrast ratios against their backgrounds (WCAG AA for text), a
   type scale, spacing, radii, borders, shadows, motion durations and easings. One theme first; say
   whether it is the night platform or the day platform and why.
3. **Type**: families that are free to self-host (name the licence). Roman script only, everywhere,
   as `docs/fiction.md` section 7 rules: no Devanagari, not even as decoration on a station board.
4. **Components** with states: station board, departure board row, ticket stub (a level), chat
   thread and message, brainstorm choice, teach panel with code blocks and a copy button, task list,
   hint drawer, verdict (wrong; works, but wrong; right), check list of a verdict with per-check
   messages, the ideal-answer diff, checklist item, impact log row, toast.
5. **Screens**, each with a wireframe drawn in text, the content, and empty, loading and error
   states: the first five minutes (name, what a yard is, open the game shell); the route map;
   the level view with its seven beats (PLAN section 4); the live yard map; the layer cake after a
   build; the impact log and production checklist; the portfolio page; settings.
6. **The live yard map** in detail: how a container, an image, a network, a volume, a published
   port, a health state, a restart and a memory limit are drawn in the railway language (use the
   word pairs in `docs/fiction.md` section 6 where they exist), and a table from Docker event
   (`create`, `start`, `die` with exit code, `health_status`, `oom`, `kill`, `destroy`, network
   `connect` and `disconnect`, volume `create` and `mount`, image `pull` and `tag`) to what the
   learner sees and for how long. It must stay readable with 12 containers, 4 networks and 6 volumes.
7. **The wrong-shell case**: the learner ran a command in a normal terminal, so the yard saw
   nothing. What the page shows.
8. **Limits**: works from 1024 px wide; keyboard reachable; honours reduced motion; the page must
   stay light because learners have 8 GB laptops (state a JavaScript budget, no animation library
   unless you justify its size, no video, no web fonts over 300 KB in total).
9. **Copy rules** for interface text (English, short) against story text (Hinglish, from the fiction
   bible), with ten example strings.

## Acceptance (`scripts/check/P0-05.sh`, exit 0, no `docker` call)
The file exists with the nine sections; at least 12 hex colours each with a contrast figure; at least
8 text wireframes; the event table has at least 12 rows; the three verdict names appear.

## Handoff
What you decided where the brief left room, what you would cut for a first version, and any
conflict with `docs/PLAN.md`.
