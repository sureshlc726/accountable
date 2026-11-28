#!/usr/bin/env node
// Stop hook: when Claude Code finishes a turn, run `npm run check:quick`. If it fails, block
// the stop once and send the failures back to Claude Code to fix. When Claude Code stops
// again after that, `stop_hook_active` is true and the hook lets it stop, so it can't loop.
import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LINES_PER_FAILURE = 40;

/** The summary, plus the last lines of each check that failed. */
function failureReport(output) {
  const sections = output.split(/^=== (.+) ===$/m);
  const failed = [...output.matchAll(/^FAIL {2}(.+)$/gm)].map((match) => match[1]);
  const details = failed.map((name) => {
    const body = sections[sections.indexOf(name) + 1] ?? "";
    const tail = body.trim().split("\n").slice(-LINES_PER_FAILURE).join("\n");
    return `--- ${name} ---\n${tail}`;
  });
  const summary = output.slice(output.lastIndexOf("=== Summary ===")).trim();
  return [summary, ...details].join("\n\n");
}

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
if (JSON.parse(raw || "{}").stop_hook_active) process.exit(0);

// stdout and stderr go to one file, so each check's output stays under its heading.
const logDir = mkdtempSync(join(tmpdir(), "accountable-check-"));
const logFile = join(logDir, "check.log");
const log = openSync(logFile, "w");
const result = spawnSync("npm", ["run", "check:quick"], {
  cwd: root,
  stdio: ["ignore", log, log],
  shell: process.platform === "win32",
});
closeSync(log);
const output = readFileSync(logFile, "utf8");
rmSync(logDir, { recursive: true, force: true });
if (result.status === 0) process.exit(0);

console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix these before finishing (this hook won't block again this turn):\n\n${failureReport(output)}`,
  }),
);
