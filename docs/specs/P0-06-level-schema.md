# P0-06: level file schema, loader, validator

**Goal.** Levels are data. This task defines the YAML format of a level and a chapter, loads and
validates them with errors that carry a file and a line, and exports the types the engine and the
UI use. A badly written level must fail here, not in front of a learner.

**Runs Docker: no.** Depends on P0-01 (done) and P0-03 (`docs/fiction.md`, for the cast).
Read first: `CLAUDE.md`, `docs/PLAN.md` section 4, `docs/fiction.md` sections 3 and 5.

## Files you own
`shared/src/level/**`, `shared/src/cli/**`, `shared/test/level/**`, `levels/README.md`,
`levels/cast.yaml`, `levels/_examples/**`, `scripts/check/P0-06.sh`, `docs/handoffs/P0-06.md`.
You may add one script line (`levels:validate`) to the root `package.json` and export from
`shared/src/index.ts`. Nothing else.

## The format
One level per file, `levels/<chapter-folder>/<NN>-<slug>.yaml`; one `chapter.yaml` per folder.
Unknown keys are errors everywhere.

**Level**

| Key | Rule |
|---|---|
| `id` | `ch<N>-<NN>-<slug>` or `chf-<NN>-<slug>`; equals the file name and the folder's chapter |
| `chapter`, `title` | chapter id; title at most 60 characters |
| `mode` | `terminal`, `file`, `oncall`, `review`, `decision`, `interview` |
| `daemon` | `dev` (default), `prod`, `cluster` |
| `needs` | `images`: every image with an explicit tag or digest, never `latest` and never untagged; `memory_mb`; optional `ports`, each inside 8080 to 8099 |
| `chat` | `{ channel, date, messages }` as in `docs/fiction.md` section 7: `channel` is one of the six listed there, `date` is a story date with no year, `messages` is 3 to 10 items of `{ at, from, text }` with `at` as `HH:MM` in increasing order and `from` an id in `levels/cast.yaml`. The learner never speaks. Text contains no emoji and no Devanagari |
| `exists` | optional Markdown: what is already built |
| `brainstorm` | `prompt` and 2 to 5 `options` (`id`, `label`, `is_reasonable`); required unless the mode is `interview` |
| `teach` | Markdown; required unless the mode is `interview` |
| `docs` | `{ url, title }`, one official page (docs.docker.com, hub.docker.com, github.com/docker, kubernetes.io); required with `teach` |
| `task` | Markdown |
| `setup` | list of actions, below |
| `hints` | 2 to 5 strings |
| `verify` | 1 or more verifier entries, below |
| `antipatterns` | list of `{ id, title, message, verify, proof? }`: checks that mean "works, but wrong", the sentence shown, and an optional `drill` that proves the harm live |
| `show_me` | `yard_map`, `layer_cake`, `request_path`, `none` |
| `ideal` | Markdown, required; optional `ideal_files`: `[{ path, content }]` |
| `checklist` | optional: the production-checklist line this level earns |
| `impact` | optional `{ metric, label }`; metric is one of `image_mb`, `build_seconds`, `stop_seconds`, `failed_requests`, `cold_start_failures`, `memory_mb` |
| `interview` | for that mode: `minutes`, `hint_cost`, `questions` |
| `solutions` | `right` (one path), `wrong` (one or more), `works_but_wrong` (exactly one per antipattern id), all under `solutions/<level id>/` |

**Setup actions** (a discriminated union on the single key of each item): `pull`, `run` (`name`,
`image`, `memory` required; `cmd`, `env`, `network`, `ports`, `mounts`, `labels` optional),
`network_create`, `volume_create`, `exec`, `write_file` (into `workspace/`), `copy_to_workspace`
(`from` under `services/`, `to` under `workspace/`), `compose_up` (`file`, `project`), `remove`
(explicit names), `wait` (for a health state or a log line, with a timeout), `plant` (`key`,
`kind`: `hex`, `booking_id`, `word`; a random value the level can hide and later ask for).
Names created by setup must be `dnr-*` or `sp-*`; a Compose project must be `seatpakki` or `dnr-*`.

**Verifier entries** (a discriminated union on `type`; define the shape of all ten now, the engine
implements them in two later tasks): `state`, `flag`, `probe`, `drill`, `image`, `build`, `file`,
`event`, `traffic`, `quiz` (PLAN section 4 says what each does). Every individual check carries a
required `fail` sentence: feedback is written per failure, never generic. A `drill` that times
something states a ratio against a baseline (`max_ratio`), never an absolute number of seconds
(decisions log, 2026-11-28).

**Templates** in any text or command: `{{player.name}}`, `{{player.id}}`, `{{plant.<key>}}`,
`{{port.<n>}}`. An unknown variable is an error at validation time.

**Chapter** (`chapter.yaml`): `id`, `title`, `station` (from the fiction bible), `premise`, `levels`
(ordered ids). Every listed level must exist and every level file must be listed.

**Cast** (`levels/cast.yaml`): the ids, names and roles from `docs/fiction.md` section 3.

## What to build
- zod schemas and inferred types for all of the above; a loader that reads a levels directory into
  a typed, frozen structure; a renderer for templates.
- Errors as `path/to/file.yaml:LINE: message`, using the YAML parser's positions.
- Cross-file checks: unique ids, chapter lists, cast ids, pinned images, name prefixes, port range,
  one `works_but_wrong` solution per antipattern, solution files exist (skippable with a flag for
  `_examples`).
- A CLI, `pnpm levels:validate [dir]`, exit 1 on any error, a one-line summary on success.
- `levels/_examples/`: three complete, plausible levels (one `terminal` with `flag` and `state`, one
  `file` with `file`, `image`, `build` and an antipattern with a `drill` proof, one `decision`).
  Their Docker facts follow the rule in `CLAUDE.md`; their chat follows the fiction bible.
- `levels/README.md`: how to write a level, two pages at most.

## Acceptance (`scripts/check/P0-06.sh`, exit 0, no `docker` call)
1. `pnpm --filter @dnr/shared test` passes, including: the three examples validate; at least 14
   invalid fixtures each fail with the expected message and a line number (unknown key, `latest`
   image, bad id, unknown cast member, missing `fail`, port out of range, bad name prefix, unknown
   template variable, antipattern without a solution, absolute drill time, missing docs link,
   level not listed in its chapter, duplicate id, wrong Compose project).
2. `pnpm levels:validate levels/_examples` exits 0; pointed at the invalid fixtures it exits 1.
3. `pnpm typecheck` and `pnpm lint` pass.

## Handoff
The check's output, the full list of verifier fields you settled on, and every place where the
format in PLAN section 4 was not enough and what you chose.
