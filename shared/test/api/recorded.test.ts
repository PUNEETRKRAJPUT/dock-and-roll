import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { expect, test } from "vitest";

import { record, RECORDED_FILE, renderRecorded } from "./record.js";

// This file does not import recorded.ts, so it can write it when it is missing or stale.
const text = renderRecorded(record());
if (process.env["DNR_RECORD"] === "1") writeFileSync(RECORDED_FILE, text);

test("the recorded fixtures are what the loader gives for levels/_examples today", () => {
  expect(existsSync(RECORDED_FILE), "recorded.ts is missing; record it (see its header)").toBe(
    true,
  );
  // Compared as text: one edit by hand, or one level file changed without recording, fails here.
  expect(readFileSync(RECORDED_FILE, "utf8")).toBe(text);
});
