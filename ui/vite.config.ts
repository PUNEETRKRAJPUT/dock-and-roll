import react from "@vitejs/plugin-react";
import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// @dnr/shared is read from its TypeScript source (the "dnr-source" export condition), in the
// browser build and in tests alike, so shared never has to be built before the UI.
export default defineConfig({
  plugins: [react()],
  resolve: { conditions: ["dnr-source", ...defaultClientConditions] },
  ssr: { resolve: { conditions: ["dnr-source", ...defaultServerConditions] } },
  build: { outDir: "dist", emptyOutDir: true },
  test: {
    environment: "node",
    include: ["{src,test}/**/*.test.{ts,tsx}"],
  },
});
