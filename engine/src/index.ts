import { GAME_ID } from "@dnr/shared";

// Kept in step with package.json by hand until the engine has a health endpoint that reports it.
const ENGINE_VERSION = "0.0.0";

export function version(): string {
  return `${GAME_ID}-engine ${ENGINE_VERSION}`;
}
