// Reads the settings in .env at the repo root, for the Node scripts that start the app.
// The backend never reads .env itself: these scripts pass the settings on, so the
// tests, which don't use these scripts, never see them (R-RUN-12).
import { existsSync } from "node:fs";
import { join } from "node:path";

export const SUPABASE_SETTINGS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];
export const ALL_SETTINGS = ["DATABASE_URL", ...SUPABASE_SETTINGS];

/** Loads .env into process.env, if it exists, without replacing what's already set. */
export function loadDotEnv(root) {
  const file = join(root, ".env");
  if (existsSync(file)) process.loadEnvFile(file);
}

/** The first setting in `names` that's missing or blank, or undefined if none is. */
export function firstMissing(names) {
  return names.find((name) => !process.env[name]?.trim());
}

export function missingMessage(name) {
  return `${name} is missing from .env. Copy .env.example to .env and fill it in, as docs/STATUS.md explains.`;
}
