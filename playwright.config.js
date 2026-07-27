import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:8080",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:8080/index.html",
    reuseExistingServer: true,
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
