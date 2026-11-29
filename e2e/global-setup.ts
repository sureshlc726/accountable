// Runs once before the end-to-end tests: makes sure the Python environment and
// Playwright's Chromium are installed (both are quick when already there; the first
// time needs the internet), builds the frontend that every worker's `vite preview`
// serves, and starts the stand-in for Supabase Auth that every test signs in through.
// It never reads .env. With ACCOUNTABLE_E2E_CHROME set, the tests use the installed
// Google Chrome, so Chromium isn't installed.
import { execFileSync, spawn } from "node:child_process";
import { join } from "node:path";
import { STAND_IN_URL } from "./people";

const root = join(__dirname, "..");
const isWin = process.platform === "win32";
const bin = (name: string) => join(root, "node_modules", ".bin", isWin ? `${name}.cmd` : name);

async function startStandIn(): Promise<() => void> {
  const port = new URL(STAND_IN_URL).port;
  const child = spawn(process.execPath, [join(root, "scripts", "stand-in-auth.mjs"), "--port", port], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
  });
  const stop = () => {
    if (child.exitCode === null) child.kill();
  };
  for (let tries = 0; tries < 100; tries++) {
    try {
      if ((await fetch(`${STAND_IN_URL}/auth/v1/.well-known/jwks.json`)).ok) return stop;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  stop();
  throw new Error(`The stand-in for Supabase Auth didn't start at ${STAND_IN_URL}. Is port ${port} in use?`);
}

export default async function globalSetup(): Promise<() => void> {
  execFileSync("uv", ["sync", "--quiet"], { cwd: root, stdio: "inherit", shell: isWin });
  if (!process.env.ACCOUNTABLE_E2E_CHROME)
    execFileSync(bin("playwright"), ["install", "chromium"], { cwd: root, stdio: "inherit", shell: isWin });
  execFileSync(bin("vite"), ["build", "--logLevel", "warn"], {
    cwd: join(root, "frontend"),
    stdio: "inherit",
    shell: isWin,
  });
  return startStandIn();
}
