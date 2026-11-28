import { cpus, totalmem } from "node:os";
import { defineConfig } from "@playwright/test";
import { E2E } from "./e2e/servers";

// The end-to-end tests run in parallel. Each worker starts its own backend, database
// and frontend server (e2e/servers.ts), so tests never share data and never touch yours.
//
// Two ways to run them:
// - `npm run test:e2e` (part of `npm test`): Playwright's own Chromium, which global
//   setup installs if it's missing. Fast, and the same on every machine.
// - `npm run test:e2e:chrome`: the installed Google Chrome. Where company policy adds
//   extensions to Chrome it can be many times slower, so it gets fewer workers and
//   longer waits.
//
// Workers: half the CPU cores, at most one per 3 GB of memory, at most 8 (3 for
// Chrome). Set ACCOUNTABLE_E2E_WORKERS to choose another number.
//
// ACCOUNTABLE_E2E_CHROME=1 makes `npm run test:e2e` drive the installed Google Chrome
// instead of downloading Chromium, keeping Chromium's waits and workers. CI sets it, to
// use the Chrome already on GitHub's runner. On CI there's also an HTML report.
const chrome = process.argv.some((arg) => arg.includes("project=chrome") || arg === "chrome");
const installedChrome = Boolean(process.env.ACCOUNTABLE_E2E_CHROME);
const autoWorkers = Math.max(
  1,
  Math.min(chrome ? 3 : 8, Math.floor(cpus().length / 2), Math.floor(totalmem() / 3_000_000_000)),
);
const workers = Number(process.env.ACCOUNTABLE_E2E_WORKERS ?? autoWorkers);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  workers,
  retries: 0,
  // Generous, for Chrome on a managed laptop; Chromium tests take a few seconds each.
  timeout: 180_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    timezoneId: E2E.tz,
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: installedChrome ? { channel: "chrome" } : {}, expect: { timeout: 10_000 } },
    { name: "chrome", use: { channel: "chrome" }, expect: { timeout: 45_000 } },
  ],
});
