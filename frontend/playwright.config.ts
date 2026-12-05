import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end smoke tests. They need the backend (seeded with demo data) and
 * the frontend running, by default on http://localhost:3000:
 *
 *   npm run dev            # from the repo root, in another terminal
 *   npm run e2e -w @marketplace/frontend
 *
 * Point E2E_BASE_URL elsewhere to test another deployment. Uses the installed
 * Google Chrome; run `npx playwright install chromium` and set
 * E2E_BROWSER=chromium to use Playwright's own build instead.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel: process.env.E2E_BROWSER === "chromium" ? undefined : "chrome" },
    },
  ],
});
