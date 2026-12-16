import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:8467",
    reducedMotion: "reduce",
    launchOptions: process.env.HAVEN_TEST_CHROME ? { executablePath: process.env.HAVEN_TEST_CHROME } : {},
  },
  webServer: {
    command: "npm run dev -- --strictPort",
    url: "http://127.0.0.1:8467",
    reuseExistingServer: false,
    env: { PORT: "8467", FIGMA_DEV_SERVER_HOST: "127.0.0.1" },
  },
});
