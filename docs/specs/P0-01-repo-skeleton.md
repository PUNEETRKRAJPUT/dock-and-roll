# P0-01: repo skeleton

**Goal.** A pnpm workspace with three TypeScript packages that builds, lints, formats and tests from
a clean clone, so every later task starts from working tooling. No game logic.

**Runs Docker: no.** Do not start any container or dev server.

## Files you own
`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.npmrc`, `.editorconfig`, `.prettierrc`,
`.prettierignore`, `eslint.config.js`, `tsconfig.base.json`, `LICENSE`, `README.md`,
`engine/**`, `ui/**`, `shared/**`, `scripts/dev/check.sh`, `scripts/check/P0-01.sh`,
`scripts/check/all.sh`, `workspace/.gitkeep`, `docs/handoffs/P0-01.md`.
You may **append** to `.gitignore` (it exists; keep what is there).

Do not touch: `docs/**` (except your handoff), `docker/**`, `start`, `stop`, `dnr`, `services/**`,
`levels/**`, `solutions/**`, `CLAUDE.md`.

## What to build
- Root `package.json`: private, `"packageManager"` pinned to the pnpm on this Mac (10.24.0),
  `"engines": { "node": ">=24" }`, scripts `build`, `test`, `lint`, `format`, `format:check`,
  `typecheck`, each working across the workspace.
- Packages `@dnr/shared`, `@dnr/engine`, `@dnr/ui`, each with its own `tsconfig.json` extending
  `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, ES modules, NodeNext for engine and shared).
- `shared/`: `src/index.ts` exporting one constant (`GAME_ID = "dnr"`) and one vitest test.
- `engine/`: `src/index.ts` that imports from `@dnr/shared` and exports `version()`; one vitest
  test. Install now, so later tasks do not fight over the lockfile: `fastify`, `ws`, `dockerode`,
  `zod`, `yaml` and their types, `tsx` for development.
- `ui/`: a Vite + React + TypeScript app that renders one line ("Dock and Roll") and builds to
  `ui/dist`. One vitest test. No router, no UI library, no CSS framework yet (the design brief
  decides those).
- ESLint flat config with `typescript-eslint`; Prettier; both pass on the tree. Ignore `workspace/`,
  `save/`, `services/`, `levels/`, `solutions/`, `docs/`, build output.
- `.gitignore` additions: `node_modules/`, build output, `save/`, `.dnr/`, `workspace/*` with
  `!workspace/.gitkeep`. Check with `git status --ignored` that no source folder is hidden by an
  old rule (Redis Quest lost three source files to a broad `coverage/` rule: anchor rules with a
  leading slash where a folder name could also be a source folder).
- `scripts/dev/check.sh`: typecheck and lint in one command, for agents to run while working.
- `scripts/check/all.sh`: runs every `scripts/check/<id>.sh` whose id is marked `done` in
  `docs/BUILD.md`, prints a pass/fail line each, exits non-zero if any fails. Bash 3.2 compatible.
- `LICENSE`: MIT, copyright holder "Puneet Kumar", year 2026.
- `README.md`: thirty lines at most: what the game is (one paragraph from `docs/PLAN.md`), that it
  is not playable yet, and the three commands a contributor needs.

## Acceptance (`scripts/check/P0-01.sh`, exit 0)
1. `pnpm install --frozen-lockfile` succeeds.
2. `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` all succeed.
3. `ui/dist/index.html` exists after the build.
4. `git status --ignored --short` lists nothing under `engine/src`, `ui/src`, `shared/src`.
5. The script itself contains no `docker` call.
Print one line per item verified.

## Handoff
`docs/handoffs/P0-01.md` with the check's output pasted, the exact versions installed, and anything
a later task must know (for example how to add a dependency without breaking a parallel task).
