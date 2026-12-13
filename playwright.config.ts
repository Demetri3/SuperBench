import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3000",
    headless: true,
    browserName:
      process.env.TEST_BROWSER === "firefox"
        ? "firefox"
        : process.env.TEST_BROWSER === "webkit"
          ? "webkit"
          : "chromium",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    trace: "retain-on-failure",
  },
  reporter: "list",
});
