import { defineConfig, devices } from "@playwright/test";

// Set BASE_URL to run the same tests against a deployment.
const baseURL = process.env.BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 6,
  timeout: 120_000,
  use: { baseURL, actionTimeout: 10_000, channel: "chrome", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : [
        { command: "node e2e/fake-store.mjs", url: "http://localhost:3199" },
        {
          command: "npx next start -p 3100",
          url: baseURL,
          // Blank credentials: the browser tests must never call a paid model or a real database.
          env: { AI_PROVIDER_API_KEY: "", GROQ_API_KEY: "", VERCEL_OIDC_TOKEN: "", KV_REST_API_URL: "http://localhost:3199", KV_REST_API_TOKEN: "test" },
        },
      ],
});
