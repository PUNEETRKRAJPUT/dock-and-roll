import { defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Tests read @dnr/shared from its TypeScript source (the "dnr-source" export condition), so
  // shared never has to be built first. Vitest runs Node code through Vite's server-side
  // resolver, which is why the setting lives under "ssr".
  ssr: { resolve: { conditions: ["dnr-source", ...defaultServerConditions] } },
  test: {
    environment: "node",
    include: ["{src,test}/**/*.test.ts"],
  },
});
