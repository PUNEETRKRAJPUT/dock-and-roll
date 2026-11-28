import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { App } from "../src/App";

test("the page shows the game's name and carries the id from @dnr/shared", () => {
  expect(renderToStaticMarkup(<App />)).toBe('<h1 data-game="dnr">Dock and Roll</h1>');
});
