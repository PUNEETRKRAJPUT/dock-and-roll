# Writing a level

A level is one YAML file. The engine has no code for any single level: what the learner sees and
how they are judged is all in that file. Check your work with `pnpm levels:validate` (the game) or
`pnpm levels:validate levels/_examples`; it prints `file:line: message` for each problem and exits 1.
Start from a copy of a file in `levels/_examples/`.

## Where it lives
```
levels/cast.yaml                                  who may speak (docs/fiction.md, section 3)
levels/ch01-gonda-junction/chapter.yaml           id, title, station, premise, levels (play order)
levels/ch01-gonda-junction/05-logs-mein-sab-likha-hai.yaml      id: ch1-05-logs-mein-sab-likha-hai
solutions/ch1-05-logs-mein-sab-likha-hai/         right, wrong-*, works-but-wrong-*
```
The folder is `ch<NN>-<slug>` (two digits; `chf-<slug>` for the finale) and its chapter id is
`ch<N>`. A level's id is the chapter id, a dash and the file name. Every level file is listed in its
`chapter.yaml` and every listed level has a file. A folder starting with `_` is skipped. Unknown
keys are errors everywhere.

## The file, top to bottom
```yaml
id: ch1-05-logs-mein-sab-likha-hai
chapter: ch1
title: "Logs mein sab likha hai"        # at most 60 characters
mode: terminal                          # terminal | file | oncall | review | decision | interview
daemon: dev                             # dev (default) | prod | cluster
needs: { images: ["alpine:3.24"], memory_mb: 64, ports: [8080] }   # ports optional, 8080 to 8099
chat:                                   # Hinglish; docs/fiction.md sections 3, 7 and 9
  channel: "#platform"                  # one of the six channels
  date: "18 November"                   # a day and a month, never a year
  messages:                             # 3 to 10 pass; a real thread has 6 to 10
    - { at: "09:31", from: vandana, text: "{{player.name}}, pehle logs dekho." }
exists: |                               # optional Markdown: what is already built
brainstorm:                             # a guess before any teaching; 2 to 5 options
  prompt: "..."
  options: [{ id: a, label: "...", is_reasonable: true }, { id: b, label: "...", is_reasonable: false }]
teach: |                                # English; one worked example that is not the answer
docs: { url: "https://docs.docker.com/...", title: "..." }   # one official page, with teach
task: |                                 # English: what to do
setup: []                               # what the engine prepares (below)
hints: ["...", "..."]                   # 2 to 5
verify: []                              # 1 or more verifier entries (below)
antipatterns: []                        # "works, but wrong" (below)
show_me: yard_map                       # yard_map | layer_cake | request_path | none (default)
ideal: |                                # the reference answer and why; optional ideal_files
checklist: "I read the logs before I restart anything."      # optional
impact: { metric: stop_seconds, label: "..." }   # optional: image_mb, build_seconds, stop_seconds,
                                        # failed_requests, cold_start_failures, memory_mb
solutions:
  right: solutions/<id>/right.sh
  wrong: [solutions/<id>/wrong-restarted.sh]                  # at least one
  works_but_wrong: { <antipattern id>: solutions/<id>/works-but-wrong-<name>.sh }   # one for each
```
`brainstorm`, `teach` and `docs` are required unless the mode is `interview`. An interview level has
`interview: { minutes, hint_cost, questions }`: `hint_cost` is minutes off the clock for each hint,
and a question is a quiz (below) without `type`.

## Rules that catch people
- **Quote text.** YAML reads `text: {{player.name}}, dekho` as a mapping. Quote chat text, times and
  file modes (`"0755"`).
- **Templates:** `{{player.name}}`, `{{player.id}}`, `{{plant.<key>}}` (planted in `setup`, above the
  action that uses it) and `{{port.<n>}}` (a port in `needs.ports`). A misspelt one is an error.
  Docker's own braces (`--format '{{.State.Status}}'`) and `${{ ... }}` are left alone.
- **Ports.** In `needs.ports` and `run.ports` write the level's number (`"8080:80"`); the engine maps
  it. In text and URLs write `{{port.8080}}`, so the learner sees the port that really answers.
- **Images** are pinned: a tag that is not `latest`, or a digest. What `setup` pulls or runs is in
  `needs.images`, unless it is built locally (`sp/...`, `dnr/...`).
- **Names.** Setup creates only `sp-*` and `dnr-*`; a Compose project is `seatpakki` or `dnr-*`.
  Checks may also name what Compose made (`seatpakki-db-1`). Files are written under `workspace/`,
  copied from `services/`, and solutions sit under `solutions/<id>/`.
- **Every check has its own `fail`:** what failed, in plain words, and the likeliest cause.
- **A drill never states seconds.** `timing` gives `max_ratio` or `min_ratio` against
  `baseline: grace_period`, measured in the same yard.
- **The chat** uses cast ids, times that do not go backwards, no emoji, Roman script only. The
  learner never speaks. The last message hands over to the task card.
- **Facts.** A Docker fact in learner-facing text comes from `docs/docker-docs-digest.md`, an
  official page, or a command you ran in a yard. Never from memory.

## Setup actions (each item has one key)
| Action | Value |
|---|---|
| `pull` | an image from `needs.images` |
| `run` | `name`, `image`, `memory` (`64m`); optional `cmd` (a list), `env`, `network`, `ports`, `mounts` (`type: volume`, `bind` or `tmpfs`; `source`, `target`, `readonly`), `labels`. Always detached |
| `network_create`, `volume_create` | `{ name }`; a network may add `internal: true` |
| `exec` | `{ container, cmd }` |
| `write_file`, `copy_to_workspace` | `{ path, content, mode }`; `{ from, to }` |
| `compose_up` | `{ file, project }` |
| `remove` | exact names: `["container/sp-old", "volume/sp-data"]` |
| `wait` | `{ container, timeout_seconds }` with `health: healthy` or `log: "text"` |
| `plant` | `{ key, kind }`: a random `hex`, `booking_id` or `word` to hide and later ask for |

## Verifiers (a check is one operator and a `fail`)
| `type` | Keys | Operators |
|---|---|---|
| `state` | `target` (`container/sp-web`, `image/...`, `network/...`, `volume/...`), `checks` | on a `path` (`State.Status`, `Mounts[0].Name`, `Config.Labels["a.b"]`): `equals`, `not_equals`, `one_of`, `matches`, `contains` (a value, or the fields an item of a list must have: `{ Name: sp-data }`), `not_contains`, `empty`, `min`, `max`; `exists` (no `path`: the object itself) |
| `flag` | `id`, `prompt`, `answer` or `answer_from: { target, path }`, `match`, `fail` | |
| `probe` | `from` (`host`, `neighbour`, `network/<name>`, `container/<name>`); one of `http`, `tcp`, `exec`; `timeout_ms`, `retry_for_seconds`, `checks` | `reachable`, `status`, `body_contains`, `body_not_contains`, `body_matches`, `body_json`; for `exec`: `exit_code`, `stdout_contains`, `stdout_not_contains`, `stdout_matches` |
| `drill` | `action` (`restart`, `kill`, `recreate`, `stop`, `cold_start`, `squeeze_memory`, `disconnect`), `target`, optional `start` (a `run` named `dnr-*`); then `timing` (stop only) and/or `then` (`state`, `probe`, `event` entries) | |
| `image` | `image`, `checks` | `max_size_mb`, `max_layers`, `non_root`, `healthcheck`, `file_present`, `file_absent`, `never_in_any_layer`, `history_contains`, `history_not_contains`, `has_label` |
| `build` | `context`, `dockerfile`, `touch` (a file changed between two builds), `checks` | `builds`, `cached_on_rebuild`, `rebuilt_on_rebuild` |
| `file` | `path`, `as` (`dockerfile`, `compose`, `yaml`, `json`, `text`), `checks` | with `instruction: CMD`: `present`, `form`, `count`, `contains`, `matches`; with `path: services.db.image`: as `state`; on the text: `exists`, `contains`, `not_contains`, `matches`, `not_matches` |
| `event` | `kind`, `action`, `name`, `attrs`, `expect`, `since`, `within_seconds`, `fail` | |
| `traffic` | `from`, `http`, `rate_per_second`, `seconds`, `during` (a drill action), `checks` | `max_failed`, `max_failed_ratio` |
| `quiz` | `id`, `question`, `select` (`one`, `many`), `options`, optional `reason` | an option is `correct: true`, or `fail: "..."`, or `antipattern: <id>` |

## Antipatterns
`{ id, title, message, verify, proof }`. `message` is what the learner is shown. `verify` is a list of
detectors (`state`, `probe`, `image`, `build`, `file`, `event`) written **without** `fail`: the
antipattern fires when all of them hold and nothing in the level's own `verify` failed. `proof` is an
optional `drill` the engine runs to show the harm live. In a decision level a quiz option fires it.
