import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": "next/dist/compiled/server-only/empty.js",
    },
  },
  // `npm run eval` measures quality; it is not a pass or fail test.
  test: { include: [process.env.npm_lifecycle_event === "eval" ? "evals/*.eval.ts" : "tests/**/*.test.{ts,tsx}"] },
});
