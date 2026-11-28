#!/usr/bin/env node
// npm run seed: replaces all data with fresh sample data, dated from today.
// Works while the app is running; refresh the browser afterwards.
// The database comes from ACCOUNTABLE_DB (default data/accountable.db).
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";

const sync = spawnSync("uv", ["sync", "--quiet"], { cwd: root, stdio: "inherit", shell: isWin });
if (sync.error || sync.status !== 0) {
  console.error("uv sync failed. Is uv installed? See docs/STATUS.md.");
  process.exit(1);
}
const result = spawnSync("uv", ["run", "--quiet", "python", "-m", "backend.seed"], {
  cwd: root,
  stdio: "inherit",
  shell: isWin,
});
process.exit(result.status ?? 1);
