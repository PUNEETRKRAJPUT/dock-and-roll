# Working in small sessions

Puneet works on this from whatever is left of his daily usage limit. So the build is cut into
**packets**: each is one task that can be finished, checked, committed and pushed in one sitting.
A session does one or more packets and stops at a packet boundary, never in the middle.

## How a session runs (rules for the orchestrator)
1. **Start a fresh session** in this folder every time. Read only: `CLAUDE.md`, `docs/BUILD.md`,
   `.claude-session-cache.md`, this file. Never continue a long old conversation: every message in
   one re-reads everything said before it.
2. **Ask Puneet how much to spend** if he has not said: "one packet", "two packets", "small only".
3. **One agent at a time.** Two at once do not cost more in total, but they empty the usage window
   twice as fast and both are cut off when it ends. Run two only when Puneet says there is room.
4. **No agent for a small job.** An agent spends 60,000 to 100,000 tokens reading before it writes a
   line. Anything the orchestrator can do in about ten tool calls, it does itself.
5. **A spec names exactly what to read**, with section numbers. Never "read the design brief": it is
   1,800 lines. Point at the two sections needed.
6. **A check runs twice per packet**: once by the agent at the end, once by the orchestrator. No
   exploratory re-runs of a whole check; run the one failing step.
7. **Before starting a packet, compare its size with what is left.** If it may not fit, do a smaller
   one or stop. A packet cut off half-way costs a re-read of its whole transcript to resume.
8. **End of session:** commit, push `main`, update the board and `.claude-session-cache.md`, confirm
   Docker has nothing named `dnrtest-*`, and say in three lines what was done and what is next.

## What things have cost (measured, tokens used by the agent that did the task)

| Task | Tokens | Why |
|---|---|---|
| One research pass over the official docs (5 of them) | 136k to 211k each | Each fetched 15 to 30 pages |
| Fiction bible | 187k | |
| P0-01 repo skeleton | 240k | 64 tool calls |
| P0-04 company code | 336k | Five services, ran three of them |
| P0-02 the yard, first pass | 388k | Ran its check 14 times while developing |
| P0-02 the yard, rework | about 130k more | Caused by a spec that let tests pull from Docker Hub |
| P0-05 design brief | 413k | Wrote 1,800 lines |
| P0-07a API contract and mock | 479k | 103 tool calls |
| P0-06 level schema | 512k | 90 tool calls, 45 test fixtures |

Sizes used below: **S** under 150k, **M** 150k to 350k, **L** 350k to 600k. Add about 30k to 60k
for the orchestrator to check and commit each packet in a fresh session.

## The packets, in order

**To the first playable game (Chapters 0 and 1, 18 levels):**

| # | Packet | Size | Docker | Notes |
|---|---|---|---|---|
| 1 | P0-09 UI shell: finish (Sonnet) | L | no | Half written (38 files in the working tree, snapshot on branch `wip/paused-2026-11-29`). Continue from the files; do not start again |
| 2 | D-03 prove the company's code: finish (Sonnet) | M | yes | Fixes to three services are in the working tree, unverified. The six stock images are already on this Mac. Its check and handoff do not exist yet |
| 3 | P0-07 engine skeleton (Fable) | L | yes | Spec ready. Includes re-recording the example data from a real yard |
| 4 | Join the page to the real engine and play one example level in a browser | S | yes | Orchestrator, no agent |
| 5 | P0-08 verifiers 1: `state`, `flag`, `probe`, `event`, `file`, `quiz` (Fable) | L | yes | Spec to write first (orchestrator, small) |
| 6 | P0-10 verifiers 2: `drill`, `image`, `build` only (Fable) | L | yes | `traffic` waits for Chapter 12 |
| 7 | P0-11 grading harness (Sonnet) | M | yes | One image store reused across levels, never a fresh yard per level |
| 8 | C0: Chapter 0, 5 levels with solutions (Fable: these set the bar for every later level) | M | yes | |
| 9 | C1 part 1: Chapter 1, levels 1 to 7 (Sonnet, from a chapter brief the orchestrator writes) | M | yes | |
| 10 | C1 part 2: levels 8 to 13 (Sonnet) | M | yes | |
| 11 | Play Chapters 0 and 1 by hand in a browser; fix what is found | M | yes | Orchestrator. **First playable ends here** |

About 3.5 to 5 million tokens in all. At one packet a day that is eleven days; at two, six.

**To Milestone 1 (add Chapters 2 and 3):**

| # | Packet | Size | Docker |
|---|---|---|---|
| 12 | P0-12 CI on Linux x86_64 and arm64 (the first proof off a Mac) (Sonnet) | M | no |
| 13, 14 | C2: images and registries, 10 levels, in two parts (Sonnet) | M, M | yes |
| 15, 16 | C3: Dockerfiles, 11 levels, in two parts (Sonnet) | M, M | yes |
| 17 | Tester round: three to five interns, one on Windows, one on 8 GB; fixes | M | yes |

**After that:** Chapters 4 to 14 and the Finale, about 130 levels. Each chapter is one small
plumbing packet when it needs new machinery (the prod yard for 12, the cluster for 13) and two or
three content packets of six or so levels. Roughly 35 to 40 packets. Chapter order is in
`docs/PLAN.md` section 5.

## Ways to make each packet cheaper (not all are free)
- **Summaries of the big documents.** A one-page `docs/design/SUMMARY.md` and a one-page level
  writer's sheet would save about 25k tokens for every agent that needs them. One S packet, worth
  doing before packet 8.
- **A level template.** Content packets should fill a fixed template from a chapter brief the
  orchestrator writes, and let the grading harness find mistakes, instead of each agent proving
  each level by hand.
- **The smallest model that does the job** (agreed 2026-11-29; the rule is in `CLAUDE.md`, Models).
  The model for each packet is in the tables above. The sizes in this file were measured with
  Fable; a Sonnet packet uses a similar number of tokens but each costs far less of the usage limit.
- **Fewer, sharper specs.** The yard rework cost about 130k tokens because the first spec let a
  test pull from Docker Hub. Ten more minutes on a spec is cheaper than one rework.
