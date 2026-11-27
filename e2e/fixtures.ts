import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test as base, expect, type Page } from "@playwright/test";
import { python, startWorkerServers, type WorkerServers } from "./servers";

function isLocal(url: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return true;
  const { hostname } = new URL(url);
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

type TestFixtures = { page: Page; problems: string[]; reseed: () => void };
type WorkerFixtures = { servers: WorkerServers };

/** Every test: this worker's own servers, fresh sample data, and it fails on any
 * console error or warning, any uncaught error, or any request that leaves this computer. */
export const test = base.extend<TestFixtures, WorkerFixtures>({
  servers: [
    async ({}, use, workerInfo) => {
      const servers = await startWorkerServers(workerInfo.parallelIndex);
      await use(servers);
      servers.stop();
    },
    { scope: "worker", timeout: 120_000 },
  ],
  baseURL: async ({ servers }, use) => {
    await use(servers.web);
  },
  /** Replaces this worker's data with fresh sample data, using the same seed command as
   * `npm run seed`. The servers keep running. */
  reseed: async ({ servers }, use) => {
    await use(() => {
      execFileSync(python, ["-m", "backend.seed"], { cwd: join(__dirname, ".."), env: servers.env, stdio: "pipe" });
    });
  },
  problems: async ({}, use) => {
    await use([]);
  },
  page: async ({ page, problems, reseed }, use) => {
    reseed();
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        problems.push(`console.${message.type()}: ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (isLocal(url)) return route.continue();
      problems.push(`external request: ${url}`);
      return route.abort();
    });
    await use(page);
    expect(problems, "console errors, warnings or external requests").toEqual([]);
  },
});

export { expect };
