#!/usr/bin/env node
// npm run check: every quality check, then every test. npm run check:quick skips the end-to-end tests.
// Each check runs even if an earlier one failed, so one run shows everything that needs fixing.
// The exit code is non-zero if any check failed.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const quick = process.argv.includes("--quick");

const CHECKS = [
  { name: "Prettier", command: "npx", args: ["prettier", "--check", "."] },
  { name: "ESLint", command: "npx", args: ["eslint", "--max-warnings=0", "."] },
  { name: "ruff format", command: "uv", args: ["run", "ruff", "format", "--check"] },
  { name: "ruff check", command: "uv", args: ["run", "ruff", "check"] },
  { name: "ty", command: "uv", args: ["run", "ty", "check"] },
  {
    name: "gitleaks, files",
    command: "gitleaks",
    args: ["dir", ".", "--config", ".gitleaks.toml", "--redact", "--no-banner", "--verbose"],
    missing: "gitleaks isn't installed. See docs/STATUS.md.",
  },
  {
    name: "gitleaks, git history",
    command: "gitleaks",
    args: ["git", ".", "--config", ".gitleaks.toml", "--redact", "--no-banner", "--verbose"],
    missing: "gitleaks isn't installed. See docs/STATUS.md.",
  },
  // tsc runs as part of the frontend tests.
  { name: "Backend tests and coverage", command: "npm", args: ["run", "test:backend"] },
  { name: "Frontend type check, tests and coverage", command: "npm", args: ["run", "test:frontend"] },
  { name: "End-to-end tests", command: "npm", args: ["run", "test:e2e"], slow: true },
];

function run(check) {
  console.log(`\n=== ${check.name} ===`);
  const result = spawnSync(check.command, check.args, { cwd: root, stdio: "inherit", shell: isWin });
  if (result.error) console.error(check.missing ?? `Couldn't run ${check.command}: ${result.error.message}`);
  return !result.error && result.status === 0;
}

const results = CHECKS.filter((check) => !(quick && check.slow)).map((check) => ({
  name: check.name,
  passed: run(check),
}));

console.log("\n=== Summary ===");
for (const { name, passed } of results) console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
const failed = results.filter((result) => !result.passed).length;
console.log(failed ? `\n${failed} of ${results.length} checks failed.` : `\nAll ${results.length} checks passed.`);
process.exit(failed ? 1 : 0);
