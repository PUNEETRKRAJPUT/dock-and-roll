import { expect, test } from "vitest";

import { GAME_ID } from "../src/index.js";

test("the game id is the prefix the start scripts and the engine agree on", () => {
  expect(GAME_ID).toBe("dnr");
});
