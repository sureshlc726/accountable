// Runs once before the end-to-end tests: makes sure the Python environment and
// Playwright's Chromium are installed (both are quick when already there; the first
// time needs the internet), and builds the frontend that every worker's
// `vite preview` serves. With ACCOUNTABLE_E2E_CHROME set, the tests use the installed
// Google Chrome, so Chromium isn't installed.
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export default function globalSetup(): void {
  const isWin = process.platform === "win32";
  execFileSync("uv", ["sync", "--quiet"], { cwd: join(__dirname, ".."), stdio: "inherit", shell: isWin });
  const bin = (name: string) => join(__dirname, "..", "node_modules", ".bin", isWin ? `${name}.cmd` : name);
  if (!process.env.ACCOUNTABLE_E2E_CHROME)
    execFileSync(bin("playwright"), ["install", "chromium"], {
      cwd: join(__dirname, ".."),
      stdio: "inherit",
      shell: isWin,
    });
  const vite = join(__dirname, "..", "node_modules", ".bin", isWin ? "vite.cmd" : "vite");
  execFileSync(vite, ["build", "--logLevel", "warn"], {
    cwd: join(__dirname, "..", "frontend"),
    stdio: "inherit",
    shell: isWin,
  });
}
