// Each Playwright worker gets servers of its own: a backend with its own database
// file, and a `vite preview` of the frontend build pointing at that backend. Tests in
// different workers never share data, so they can run at the same time.
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { STAND_IN_URL } from "./people";

export const E2E = {
  today: "2026-11-27",
  tz: "UTC",
  /** Worker n uses API port 8101+n and web port 5201+n. */
  apiPortBase: 8101,
  webPortBase: 5201,
};

const root = join(__dirname, "..");
const isWin = process.platform === "win32";
/** The project's Python, set up by `uv sync` in global setup. Calling it directly, not
 * through `uv run`, keeps many workers from queuing on uv's lock. */
export const python = join(root, ".venv", isWin ? "Scripts" : "bin", isWin ? "python.exe" : "python");

export type WorkerServers = { web: string; api: string; db: string; env: NodeJS.ProcessEnv; stop: () => void };

/** Each backend has its own SQLite file and signs people in through the stand-in on this
 * computer, so the tests never reach Supabase. */
export function backendEnv(db: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ACCOUNTABLE_DB: db,
    ACCOUNTABLE_TODAY: E2E.today,
    ACCOUNTABLE_TZ: E2E.tz,
    SUPABASE_URL: STAND_IN_URL,
    SUPABASE_PUBLISHABLE_KEY: "stand-in-publishable-key",
  };
  delete env.DATABASE_URL;
  return env;
}

function start(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): ChildProcess {
  const child = spawn(command, args, { cwd, env, detached: !isWin, shell: isWin, stdio: ["ignore", "ignore", "pipe"] });
  let errors = "";
  child.stderr?.on("data", (chunk) => {
    errors = (errors + chunk.toString()).slice(-4000);
  });
  child.on("exit", (code) => {
    if (code && code !== 0 && !stopping.has(child))
      console.error(`[e2e] ${command} ${args.join(" ")} exited with ${code}\n${errors}`);
  });
  return child;
}

const stopping = new Set<ChildProcess>();

function kill(child: ChildProcess): void {
  if (!child.pid || child.exitCode !== null) return;
  stopping.add(child);
  try {
    if (isWin) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(-child.pid, "SIGTERM");
  } catch {
    // already gone
  }
}

async function waitFor(url: string, what: string): Promise<void> {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`The e2e ${what} at ${url} didn't start within 90 seconds`);
}

export async function startWorkerServers(index: number): Promise<WorkerServers> {
  const apiPort = E2E.apiPortBase + index;
  const webPort = E2E.webPortBase + index;
  const db = `data/e2e-${index}.db`;
  // A new file each run: the backend migrates it and fills it with sample data on start.
  for (const suffix of ["", "-wal", "-shm"]) rmSync(join(root, db + suffix), { force: true });
  const env = backendEnv(db);

  const api = start(python, ["-m", "uvicorn", "backend.main:app", "--port", String(apiPort)], root, env);
  const vite = join(root, "node_modules", ".bin", isWin ? "vite.cmd" : "vite");
  // Each worker runs its own preview of the same build. Previews only read files, so
  // Vite's one-server-per-project lock can safely be bypassed.
  const web = start(
    vite,
    ["preview", "--port", String(webPort), "--strictPort", "--bypass-lock"],
    join(root, "frontend"),
    {
      ...process.env,
      ACCOUNTABLE_API_PORT: String(apiPort),
      ACCOUNTABLE_WEB_PORT: String(webPort),
    },
  );
  const stop = () => {
    kill(web);
    kill(api);
  };
  try {
    await waitFor(`http://127.0.0.1:${apiPort}/api/health`, "backend");
    await waitFor(`http://localhost:${webPort}/api/health`, "frontend");
  } catch (error) {
    stop();
    throw error;
  }
  return { web: `http://localhost:${webPort}`, api: `http://127.0.0.1:${apiPort}`, db, env, stop };
}
