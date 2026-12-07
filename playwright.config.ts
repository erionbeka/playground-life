import { defineConfig, devices } from "@playwright/test";

const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim();
const baseURL = externalBaseURL || "http://127.0.0.1:8090";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  outputDir: "test-results/e2e",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  // Local runs start Vite automatically. When PLAYWRIGHT_BASE_URL is set,
  // test the explicitly selected host (including production) without starting
  // a local server or changing the target environment.
  ...(externalBaseURL ? {} : {
    webServer: {
      command: "npm run dev -- --host 127.0.0.1 --port 8090",
      url: "http://127.0.0.1:8090",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  }),
});
