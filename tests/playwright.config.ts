import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// Target: SWIPE_URL (a file:// path or http URL of any swipe screen).
// Default: the super-app home landing in project files.
//   SWIPE_URL=file:///abs/path/screen.html npx playwright test
const target =
  process.env.SWIPE_URL ??
  "file://" + path.resolve(__dirname, "../01-prototypes/swipe-home.html");

export default defineConfig({
  testDir: "./tests",
  timeout: 40_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  reporter: [["list"], ["json", { outputFile: "results.json" }]],
  use: { baseURL: target, locale: "en-GB", timezoneId: "Europe/Istanbul", trace: "off" },
  projects: [
    // Reference phone: mid-range Android, the bulk of the Turkish market.
    { name: "phone", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL } }, // PW_CHANNEL=msedge uses an installed browser
  ],
});
