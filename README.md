# Dock and Roll

A backend intern clones this repo, runs one command, and learns Docker by doing the real work of a
small ticket-booking startup, from the first `docker run` to a zero-downtime rollout on a
three-node cluster. Everything is local. The learner types real `docker` commands in their own
terminal; a browser page tells the story, sets the task, watches what they do and judges it.

**Status: not playable yet.** The platform is being built. `docs/BUILD.md` is the task board and
`docs/PLAN.md` is the design.

## Working on it

Playing will need only Docker, Git and bash. Building the game needs Node 24 and pnpm 10.24.0
(`corepack enable` once, and `pnpm` inside this folder is the pinned version).

```bash
pnpm install            # once, and again whenever pnpm-lock.yaml changes
scripts/dev/check.sh    # typecheck, lint and format check, while you work
pnpm test               # the unit tests of shared, engine and ui
```

`pnpm build` compiles all three packages and writes the page to `ui/dist`. `pnpm format` fixes what
the format check complains about. `CLAUDE.md` has the rules every change follows.

## License

MIT. See `LICENSE`.
