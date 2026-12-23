import { defineConfig } from "@playwright/test";

// Live checks against a running app (npm run dev, or BASE_URL=https://staging.example.com).
// Only the files listed in testMatch run: tests/comprehensive-audit.spec.ts is an old manual audit.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["protected-routes.spec.ts"],
  // PW_CHANNEL=chrome uses the installed Chrome instead of a downloaded Playwright browser
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", channel: process.env.PW_CHANNEL || undefined },
});
