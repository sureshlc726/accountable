#!/usr/bin/env node
// npm start: runs the built app on this computer the way Render runs it (R-RUN-13).
//
// 1. Reads .env and stops, naming the setting, if DATABASE_URL, SUPABASE_URL or
//    SUPABASE_PUBLISHABLE_KEY is missing.
// 2. Builds the frontend.
// 3. Starts one FastAPI server on port 8000 that serves the built frontend and the API,
//    against Postgres at DATABASE_URL (no ACCOUNTABLE_DB), and opens the browser.
// Ctrl+C stops it. Plain Node only, so it works the same on Mac, Linux and Windows.
import { spawn, spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_SETTINGS, firstMissing, loadDotEnv, missingMessage } from "./settings.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const PORT = 8000;
const ADDRESS = `http://localhost:${PORT}`;

const say = (text) => console.log(`\x1b[36m[accountable]\x1b[0m ${text}`);
const fail = (text) => {
  console.error(`\x1b[31m[accountable]\x1b[0m ${text}`);
  process.exit(1);
};

function run(command, args, failure) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: isWin });
  if (result.error || result.status !== 0) fail(failure);
}

function openBrowser() {
  if (process.env.ACCOUNTABLE_NO_OPEN) return;
  const [command, args] =
    process.platform === "darwin"
      ? ["open", [ADDRESS]]
      : isWin
        ? ["cmd", ["/c", "start", "", ADDRESS]]
        : ["xdg-open", [ADDRESS]];
  spawn(command, args, { stdio: "ignore", detached: true }).unref();
}

async function waitUntilUp() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

loadDotEnv(root);
const missing = firstMissing(ALL_SETTINGS);
if (missing) fail(missingMessage(missing));

run("uv", ["sync", "--quiet"], "uv sync failed. Is uv installed? See docs/STATUS.md.");
say("Building the frontend…");
run(npm, ["run", "build", "-w", "frontend"], "The frontend build failed. See the lines above.");

const env = { ...process.env };
delete env.ACCOUNTABLE_DB; // so the backend uses DATABASE_URL, as on Render
say("Starting the built app against Supabase's Postgres…");
const server = spawn("uv", ["run", "--quiet", "uvicorn", "backend.main:app", "--port", String(PORT)], {
  cwd: root,
  env,
  stdio: "inherit",
  shell: isWin,
});
server.on("exit", (code) => process.exit(code ?? 1));
process.on("SIGINT", () => server.kill("SIGINT"));
process.on("SIGTERM", () => server.kill("SIGTERM"));

if (await waitUntilUp()) {
  say(`Accountable is at ${ADDRESS}  (Ctrl+C to stop)`);
  openBrowser();
} else {
  say("The app didn't answer within a minute. Look at the lines above for the reason.");
}
