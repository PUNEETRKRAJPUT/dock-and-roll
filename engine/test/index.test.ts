import { expect, test } from "vitest";

import { version } from "../src/index.js";

test("version() names the game through @dnr/shared", () => {
  expect(version()).toBe("dnr-engine 0.0.0");
});
