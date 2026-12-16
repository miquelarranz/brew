import { defineConfig, devices } from "@playwright/test";

// E2E_PORT lets parallel checkouts run side by side.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: "chromium", use: { ...devices["Pixel 7"] } }],
  // Test the production build, as it runs on Fly.
  webServer: {
    command: "pnpm build && pnpm start",
    env: { PORT: String(port) },
    url: `http://localhost:${port}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
