#!/usr/bin/env node
// npm run dev: the one command that starts Accountable.
//
// 1. Checks that Node.js 24+ and uv are installed, and says how to install them if not.
// 2. Reads .env and stops, naming the setting, if SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY
//    is missing. The data stays in the local SQLite file: DATABASE_URL is never passed on.
// 3. Installs npm packages if they're missing or out of date, and Python packages with uv.
// 4. Starts the backend (port 8000), waits until it answers, then starts the
//    frontend (port 5173) and opens the browser.
//
// npm run dev:local-auth (--local-auth) signs in against the stand-in for Supabase Auth
// on this computer instead, so it needs no settings and no internet connection.
// Ctrl+C stops everything. Plain Node only, so it works the same on Mac, Linux and Windows.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { firstMissing, loadDotEnv, missingMessage, SUPABASE_SETTINGS } from "./settings.mjs";
import { describePeople, STAND_IN_PORT, startStandIn } from "./stand-in-auth.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const API_PORT = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const WEB_PORT = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const LOCAL_AUTH = process.argv.includes("--local-auth");
const LOCAL_DB = "data/accountable.db";

const say = (text) => console.log(`\x1b[36m[accountable]\x1b[0m ${text}`);
const fail = (text) => {
  console.error(`\x1b[31m[accountable]\x1b[0m ${text}`);
  process.exit(1);
};

function checkTools() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 24) {
    fail(
      `Node.js 24 or later is needed, and this is ${process.versions.node}. Install the current LTS from https://nodejs.org and run npm run dev again.`,
    );
  }
  const uv = spawnSync("uv", ["--version"], { stdio: "ignore", shell: isWin });
  if (uv.error || uv.status !== 0) {
    fail(
      "uv is needed to run the backend, and it isn't installed.\n" +
        "  Mac or Linux:  curl -LsSf https://astral.sh/uv/install.sh | sh\n" +
        '  Windows:       powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"\n' +
        "Then open a new terminal and run npm run dev again.",
    );
  }
}

function installIfNeeded() {
  const lock = join(root, "package-lock.json");
  const installed = join(root, "node_modules", ".package-lock.json");
  const stale = !existsSync(installed) || (existsSync(lock) && statSync(lock).mtimeMs > statSync(installed).mtimeMs);
  if (stale) {
    say("Installing npm packages (first run, or they changed). This needs the internet once.");
    const result = spawnSync(npm, ["install"], { cwd: root, stdio: "inherit", shell: isWin });
    if (result.status !== 0) fail("npm install failed. Check your internet connection and try again.");
  }
  say("Checking Python packages with uv. The first run downloads Python 3.12 and the packages.");
  const result = spawnSync("uv", ["sync", "--quiet"], { cwd: root, stdio: "inherit", shell: isWin });
  if (result.status !== 0) fail("uv sync failed. Check your internet connection and try again.");
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

const children = [];

function start(name, color, command, args, env = process.env) {
  const child = spawn(command, args, {
    cwd: root,
    env,
    shell: isWin,
    detached: !isWin,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const prefix = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) out.write(prefix + line + "\n");
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => {
    if (!stopping) {
      say(`${name} stopped${code ? ` with code ${code}` : ""}. Stopping everything.`);
      stopAll(code ?? 1);
    }
  });
  children.push(child);
  return child;
}

let stopping = false;
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    try {
      if (isWin) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(-child.pid, "SIGTERM");
    } catch {
      // already gone
    }
  }
  setTimeout(() => process.exit(code), 300);
}

async function waitForBackend() {
  const url = `http://127.0.0.1:${API_PORT}/api/health`;
  for (let i = 0; i < 120; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  fail("The backend didn't start within a minute. Look at the [api] lines above for the reason.");
}

/** Where the backend signs people in: Supabase, from .env, or the stand-in on this computer. */
async function signInSettings() {
  if (!LOCAL_AUTH) {
    loadDotEnv(root);
    const missing = firstMissing(SUPABASE_SETTINGS);
    if (missing) fail(missingMessage(missing));
    return { SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY };
  }
  if (!(await portIsFree(STAND_IN_PORT))) fail(`Port ${STAND_IN_PORT}, for the stand-in sign-in, is already in use.`);
  const standIn = await startStandIn();
  say(`Signing in against the stand-in at ${standIn.url}. Made-up people:\n${describePeople()}`);
  return { SUPABASE_URL: standIn.url, SUPABASE_PUBLISHABLE_KEY: "stand-in-publishable-key" };
}

function backendEnv(signIn) {
  // The local file, never DATABASE_URL: npm run dev never touches the team's database.
  const env = { ...process.env, ...signIn, ACCOUNTABLE_DB: process.env.ACCOUNTABLE_DB ?? LOCAL_DB };
  delete env.DATABASE_URL;
  return env;
}

async function main() {
  checkTools();
  const signIn = await signInSettings();
  installIfNeeded();
  for (const port of [API_PORT, WEB_PORT]) {
    if (!(await portIsFree(port))) {
      fail(
        `Port ${port} is already in use, perhaps by another copy of Accountable. Close it and run npm run dev again.`,
      );
    }
  }
  process.on("SIGINT", () => stopAll(0));
  process.on("SIGTERM", () => stopAll(0));

  say("Starting the backend…");
  start(
    "api",
    35,
    "uv",
    [
      "run",
      "--quiet",
      "uvicorn",
      "backend.main:app",
      "--port",
      String(API_PORT),
      "--reload",
      "--reload-dir",
      "backend",
    ],
    backendEnv(signIn),
  );
  await waitForBackend();
  say("Starting the frontend…");
  const open = process.env.ACCOUNTABLE_NO_OPEN ? [] : ["--", "--open"];
  start("web", 32, npm, ["run", "dev", "-w", "frontend", ...open], {
    ...process.env,
    ACCOUNTABLE_API_PORT: String(API_PORT),
    ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
  });
  say(`Accountable is at http://localhost:${WEB_PORT}  (Ctrl+C to stop)`);
}

main();
