import { defineConfig, devices } from "@playwright/test";

const port = process.env.PLAYWRIGHT_PORT || "8091";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${port}`,
    url: `${baseURL}/index.html`,
    reuseExistingServer: false,
    timeout: 120000,
  },
  projects: [
    {
      name: "chromium",
      testIgnore: /offline\.spec\.js/,
      use: { ...devices["Desktop Chrome"], serviceWorkers: "block" },
    },
    {
      name: "mobile-chrome",
      testIgnore: /offline\.spec\.js/,
      use: { ...devices["Pixel 7"], serviceWorkers: "block" },
    },
    {
      name: "webkit",
      testIgnore: /offline\.spec\.js/,
      use: { ...devices["Desktop Safari"], serviceWorkers: "block" },
    },
    {
      name: "offline-chromium",
      testMatch: /offline\.spec\.js/,
      use: { ...devices["Desktop Chrome"], serviceWorkers: "allow" },
    },
  ],
});
