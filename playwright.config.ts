import { defineConfig } from "@playwright/test";

// Live checks against a running app (npm run dev, or BASE_URL=https://staging.example.com).
export default defineConfig({
  testDir: "./tests",
  testMatch: ["protected-routes.spec.ts", "unknown-routes.spec.ts", "organizations.spec.ts"],
  // PW_CHANNEL=chrome uses the installed Chrome instead of a downloaded Playwright browser
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", channel: process.env.PW_CHANNEL || undefined },
});
