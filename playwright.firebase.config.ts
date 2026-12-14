import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/firebase-browser",
  outputDir: "test-results-firebase",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3001", headless: true, launchOptions: { channel: "chrome" }, trace: "retain-on-failure" },
  timeout: 60_000,
  webServer: { command: "npm run dev:emulator", url: "http://127.0.0.1:3001", reuseExistingServer: false, timeout: 60_000, env: { EMULATOR_POST_COOLDOWN_MS: "0" } },
});
