/**
 * `pnpm mock:engine`: the mock engine as a process. It listens on 127.0.0.1 only, on port
 * 24300 unless told otherwise, prints one JSON line when it is ready and one when it stops,
 * and exits 0 on SIGTERM or SIGINT.
 *
 *   pnpm mock:engine                      the three example levels on port 24300
 *   pnpm mock:engine --port 24305         another port (or DNR_MOCK_PORT)
 *   pnpm mock:engine --levels levels      another levels directory (or DNR_MOCK_LEVELS)
 */
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { LevelLoadError, loadLevelsOrThrow } from "@dnr/shared";

import { createMockEngine, MOCK_VERSION } from "./app.js";

const HOST = "127.0.0.1";
const DEFAULT_PORT = 24300;
/** CLAUDE.md, Ports: tests and tools use 24100 and up. The game's own ports are never taken. */
const LOWEST_PORT = 24100;
const EXAMPLES = join(import.meta.dirname, "..", "..", "levels", "_examples");

const say = (line: Record<string, unknown>) => console.log(JSON.stringify(line));

function fail(message: string): never {
  console.error(`mock:engine: ${message}`);
  process.exit(2);
}

const { values } = parseArgs({
  options: { port: { type: "string" }, levels: { type: "string" } },
  strict: true,
});

const port = Number(values.port ?? process.env["DNR_MOCK_PORT"] ?? DEFAULT_PORT);
if (!Number.isInteger(port) || port < LOWEST_PORT || port > 65535) {
  fail(`the port must be a whole number from ${LOWEST_PORT} to 65535, not "${values.port}"`);
}
const levelsDir = resolve(values.levels ?? process.env["DNR_MOCK_LEVELS"] ?? EXAMPLES);

const engine = (() => {
  try {
    // Solutions are not needed to serve a level, so their files are not looked for.
    return createMockEngine(loadLevelsOrThrow(levelsDir, { checkFiles: false }));
  } catch (error) {
    if (error instanceof LevelLoadError) fail(error.message);
    throw error;
  }
})();

let stopping = false;
async function stop(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  await engine.close();
  say({ msg: "stopped", signal });
  process.exitCode = 0;
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    stop(signal).catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
  });
}

try {
  await engine.app.listen({ host: HOST, port });
} catch (error) {
  fail(
    `could not listen on ${HOST}:${port}: ${error instanceof Error ? error.message : String(error)}`,
  );
}
say({
  msg: "listening",
  version: MOCK_VERSION,
  url: `http://${HOST}:${port}`,
  pid: process.pid,
  levels: levelsDir,
});
