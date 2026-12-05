const { defineConfig } = require("@playwright/test");
const port = process.env.UI_TEST_PORT || "3100";

module.exports = defineConfig({
  testDir: "./tests/ui",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: "chromium",
    trace: "retain-on-failure"
  },
  webServer: {
    command: `PORT=${port} INVENTORY_PORT=4101 BOOKING_PORT=4102 npm start`,
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});
