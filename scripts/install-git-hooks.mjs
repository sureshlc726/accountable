#!/usr/bin/env node
// Runs on `npm install` (the "prepare" script): sets up the git hooks in lefthook.yml.
// Outside a git repository, such as a deploy build from a copy of the code, there are no
// hooks to set up, so it skips them instead of failing the install.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shell = process.platform === "win32";

const insideGit = spawnSync("git", ["rev-parse", "--git-dir"], { cwd: root, stdio: "ignore", shell }).status === 0;
if (!insideGit) {
  console.log("Not a git repository, so the git hooks weren't set up.");
  process.exit(0);
}
const result = spawnSync("npx", ["lefthook", "install"], { cwd: root, stdio: "inherit", shell });
process.exit(result.status ?? 1);
