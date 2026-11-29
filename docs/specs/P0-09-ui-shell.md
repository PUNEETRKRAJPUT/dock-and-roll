# P0-09: UI shell

**Goal.** The page the learner keeps beside their terminal: it tells the story, sets the task,
draws what Docker is doing as it happens, and shows the verdict. This task builds the first
version, enough to play Chapters 0 to 3, against the API contract and the mock engine, so it needs
no Docker and no real engine.

**Runs Docker: no.** Depends on P0-01, P0-05 (design brief), P0-06, P0-07a (contract and mock).
Read first: `CLAUDE.md`; `docs/design/EXPERIENCE.md` (all of it: it is your specification; where
this spec is silent the brief decides); `docs/handoffs/P0-05.md` (its "keep" and "cut" lists for a
first version); `docs/handoffs/P0-07a.md` and `shared/src/api` (every shape and path you may use);
`docs/fiction.md` section 7 (interface text is English, story text is Hinglish, no emoji, Roman
script only). If your session lists a skill named `ui-ux-pro-max`, load it for accessibility and
interaction guidance; the brief wins where they differ.

## Files you own
`ui/**`, `scripts/check/P0-09.sh`, `docs/handoffs/P0-09.md`. You are the one task of this wave that
may change `pnpm-lock.yaml`: add only what you need and justify each dependency and its size in the
handoff. Do not touch `shared/**`, `engine/**` or anything else; if a shape in `shared/src/api` is
wrong or missing, do not work around it: list it in the handoff.

## What to build (first version)
Everything on the brief's "keep" list, nothing on its "cut" list:

1. **The frame** and navigation (brief 5.0), from 640 px wide, so it fits beside a terminal.
2. **The first five minutes** (5.1): the name, what a yard is, how to open the game shell
   (`./dnr shell`), and the moment the page sees the learner's first event.
3. **The route map** (5.2): stations and levels from `GameState`, with locked, open, started and
   passed states.
4. **The level view** (5.3) with its seven beats: the chat thread, what exists, the brainstorm
   (choice and one line, sent before teach unlocks), teach with code blocks and a copy button, the
   task, hints one at a time, Verify, the verdict with one message per check, the proof steps of a
   "works, but wrong", and the ideal answer once unlocked. Modes `terminal`, `file` and `review`;
   `interview`, `oncall` and `decision` render with a plain fallback.
5. **The live yard map** (5.4 and section 6): lanes for networks, coaches for containers with every
   state in the brief (created, running, healthy, unhealthy, restarting, exited with its code,
   killed for memory), published ports, volumes, the board view and the event list. It is driven by
   `world` snapshots; `docker` events only add the moment (the brief's event table says what each
   shows and for how long). It stays readable with 12 containers, 4 networks and 6 volumes.
6. **The wrong-shell block** (section 7) and the yard-unreachable state.
7. Stubs, one screen each, for the checklist and the impact log; settings with reduced motion only.

Rules from the brief that are not optional: its tokens, fonts (self-hosted in `ui/public/fonts`
with their licence file; nothing loaded from another origin at run time), the JavaScript budget,
keyboard reach, `prefers-reduced-motion`, and the contrast figures. No animation library. No
terminal in the page. The page must work with the WebSocket down (it says so and retries) and
never lose what the learner typed in the brainstorm box.

## How to build it
- State is derived from the API: one small store, a WebSocket client that reconnects with `since`,
  and a pure function from (snapshot, events) to what the map shows; that function is where the
  tests go.
- Develop against `pnpm mock:engine`; a Vite proxy sends `/api`, `/health` and `/ws` to it. The dev
  server uses port 24310 on 127.0.0.1. Paths and types come from `@dnr/shared`, never typed again.
- Markdown from level files is rendered safely (no raw HTML through), with code blocks.

## Acceptance (`scripts/check/P0-09.sh`, exit 0, no `docker` call)
1. `pnpm --filter @dnr/ui test` passes, including: the map function over each of the three event
   scripts in `shared/src/api/fixtures` ends in the state the script's last snapshot describes;
   each of the three verdict fixtures renders its checks and, for "works, but wrong", its proof
   steps; a level renders from each of the three example `LevelView`s with no missing beat; the
   brainstorm must be sent before teach is shown.
2. `pnpm --filter @dnr/ui build` succeeds; the JavaScript and font totals are inside the brief's
   budgets (print them); the built files reference no other origin.
3. With the mock running, the built page served by `vite preview` on a test port answers, and a
   headless request for `/` and for a level route returns the app shell.
4. `pnpm typecheck`, `pnpm lint`, `pnpm format:check` pass; the earlier checks still pass.
No dev server, preview or mock is left running.

## Handoff
The check's output; the bundle and font sizes; each dependency added and why; every screen with
the one thing about it you are least sure of; every shape or path you needed from the contract and
did not find. The orchestrator will open the page against the mock in a browser and play the three
event scripts before accepting; say how to start that in two commands.
