#!/usr/bin/env node
// npm run check: every quality check, then every test. npm run check:quick skips the end-to-end tests.
// Each check runs even if an earlier one failed, so one run shows everything that needs fixing.
// The exit code is non-zero if any check failed.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const quick = process.argv.includes("--quick");

const NPM_REGISTRY = "https://registry.npmjs.org/";
const PYPI_REGISTRY = "https://pypi.org/simple";

// A package resolved from a company mirror installs on this laptop but not in CI or on Render,
// so every package must come from the public registries.
function offRegistryPackages() {
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  const npm = Object.entries(lock.packages ?? {})
    .filter(([, entry]) => entry.resolved && !entry.link && !entry.resolved.startsWith(NPM_REGISTRY))
    .map(([path, entry]) => `package-lock.json: ${path} from ${entry.resolved}`);
  const uvLock = readFileSync(join(root, "uv.lock"), "utf8");
  const python = uvLock
    .split("[[package]]")
    .map((block) => ({
      name: block.match(/^name = "([^"]+)"/m)?.[1],
      registry: block.match(/^source = \{ registry = "([^"]+)" \}/m)?.[1],
    }))
    .filter(({ registry }) => registry && registry !== PYPI_REGISTRY)
    .map(({ name, registry }) => `uv.lock: ${name} from ${registry}`);
  return [...npm, ...python];
}

function checkRegistries() {
  const offRegistry = offRegistryPackages();
  for (const line of offRegistry) console.error(line);
  if (offRegistry.length) {
    console.error(`\nEvery package must come from ${NPM_REGISTRY} or ${PYPI_REGISTRY}. See docs/STATUS.md.`);
  } else {
    console.log("Every package comes from the public npm and PyPI registries.");
  }
  return offRegistry.length === 0;
}

const CHECKS = [
  { name: "registry", run: checkRegistries },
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
  if (check.run) return check.run();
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
