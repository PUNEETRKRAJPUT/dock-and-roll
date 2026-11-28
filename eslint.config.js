import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([
    "**/node_modules/",
    "**/dist/",
    // Not part of the workspace: the learner's files, their progress, the fictional company's
    // code, level data, reference solutions, documents, and what the start scripts own.
    "workspace/",
    "save/",
    "services/",
    "levels/",
    "solutions/",
    "docs/",
    "docker/",
    ".dnr/",
  ]),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        // Each file is checked with the nearest tsconfig.json, so that file must include it.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // CLAUDE.md, Style: no default exports except where a framework requires one.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ExportDefaultDeclaration",
          message: "Use a named export. Default exports are for config files a tool loads.",
        },
      ],
    },
  },

  // Plain JavaScript has no tsconfig to be checked against.
  { files: ["**/*.{js,mjs,cjs}"], extends: [tseslint.configs.disableTypeChecked] },

  // Tool configs: the tool decides the shape, and it wants a default export.
  { files: ["**/*.config.{js,ts}"], rules: { "no-restricted-syntax": "off" } },
);
