import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test as base, type Browser, expect, type Page } from "@playwright/test";
import { PEOPLE, type Person, STAND_IN_URL } from "./people";
import { python, startWorkerServers, type WorkerServers } from "./servers";

export { PEOPLE, type Person };

function isLocal(url: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return true;
  const { hostname } = new URL(url);
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/** Fails the test on any console error or warning, uncaught error, or request that leaves
 * this computer. Sign-in goes to the stand-in, which is on this computer. */
async function watch(page: Page, problems: string[]): Promise<void> {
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
}

/** Signs in through the sign-in screen and saves the browser's state, so tests start signed in. */
async function signInThroughTheScreen(browser: Browser, baseURL: string, person: Person, path: string) {
  // Empty storage: inside a test, new contexts otherwise get that test's signed-in state.
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/");
  await signInOnScreen(page, person);
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
  await context.storageState({ path });
  await context.close();
  return path;
}

export async function signInOnScreen(page: Page, person: Person): Promise<void> {
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** A token from the stand-in, for reading the API directly in a test. */
async function tokenFrom(person: Person): Promise<string> {
  const response = await fetch(`${STAND_IN_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: person.email, password: person.password }),
  });
  return ((await response.json()) as { access_token: string }).access_token;
}

function cached<T>(make: (person: Person) => Promise<T>): (person: Person) => Promise<T> {
  const made = new Map<string, Promise<T>>();
  return (person) => {
    if (!made.has(person.email)) made.set(person.email, make(person));
    return made.get(person.email)!;
  };
}

type TestFixtures = {
  page: Page;
  problems: string[];
  reseed: () => void;
  /** Start with nobody signed in, as the auth tests do. */
  signedOut: boolean;
  /** Who the test is signed in as. */
  asPerson: Person;
  /** A second browser, signed in as someone else, watched like the first. */
  openAs: (person: Person) => Promise<Page>;
};
type WorkerFixtures = {
  servers: WorkerServers;
  savedSignIn: (person: Person) => Promise<string>;
  tokenFor: (person: Person) => Promise<string>;
};

/** Every test: this worker's own servers, fresh sample data, signed in as Ana Ruiz unless
 * it says otherwise, and it fails on any console problem or outside request. */
export const test = base.extend<TestFixtures, WorkerFixtures>({
  servers: [
    async ({}, use, workerInfo) => {
      const servers = await startWorkerServers(workerInfo.parallelIndex);
      await use(servers);
      servers.stop();
    },
    { scope: "worker", timeout: 120_000 },
  ],
  savedSignIn: [
    async ({ browser, servers }, use, workerInfo) => {
      const folder = workerInfo.project.outputDir;
      await use(
        cached((person) =>
          signInThroughTheScreen(
            browser,
            servers.web,
            person,
            join(folder, `.signed-in-${workerInfo.parallelIndex}-${person.email}.json`),
          ),
        ),
      );
    },
    { scope: "worker", timeout: 60_000 },
  ],
  tokenFor: [
    async ({}, use) => {
      await use(cached(tokenFrom));
    },
    { scope: "worker" },
  ],
  signedOut: [false, { option: true }],
  asPerson: [PEOPLE.ana, { option: true }],
  baseURL: async ({ servers }, use) => {
    await use(servers.web);
  },
  storageState: async ({ signedOut, asPerson, savedSignIn }, use) => {
    await use(signedOut ? undefined : await savedSignIn(asPerson));
  },
  /** The API, read directly as the signed-in person, to check what was saved. */
  request: async ({ playwright, baseURL, asPerson, tokenFor }, use) => {
    const context = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Authorization: `Bearer ${await tokenFor(asPerson)}` },
    });
    await use(context);
    await context.dispose();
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
    await watch(page, problems);
    await use(page);
    expect(problems, "console errors, warnings or external requests").toEqual([]);
  },
  openAs: async ({ browser, baseURL, savedSignIn, problems }, use, testInfo) => {
    const contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
    await use(async (person) => {
      const context = await browser.newContext({
        baseURL,
        storageState: await savedSignIn(person),
        timezoneId: testInfo.project.use.timezoneId,
        locale: testInfo.project.use.locale,
        viewport: testInfo.project.use.viewport,
      });
      contexts.push(context);
      const page = await context.newPage();
      await watch(page, problems);
      return page;
    });
    for (const context of contexts) await context.close();
  },
});

export { expect };
