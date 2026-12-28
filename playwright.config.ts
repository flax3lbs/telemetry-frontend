import { defineConfig, devices } from "@playwright/test";

// Not the usual 5173, so the tests can run while you use the dashboard.
const URL = "http://localhost:5199";

export default defineConfig({
  testDir: "e2e",
  reporter: "list",
  use: { baseURL: URL, trace: "retain-on-failure" },
  // Every test runs at both sizes, because the list and the form are laid out differently.
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "phone", use: devices["Pixel 7"] },
  ],
  // Starts the dashboard with the mock API, and stops it afterwards. Vite normally refuses to
  // start twice for one project; --bypass-lock allows it, so `start:mock` can stay open.
  webServer: {
    command: "npm run start:mock -- --host localhost --port 5199 --strictPort --bypass-lock",
    url: URL,
  },
});
