#!/usr/bin/env node
// Regenerates the frontend's API types from the backend.
//   1. Writes the backend's OpenAPI schema to frontend/src/api/openapi.json
//   2. Generates frontend/src/api/schema.d.ts from it with openapi-typescript
// Run it after changing any route or schema: npm run gen:api
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const schema = join("frontend", "src", "api", "openapi.json");
const types = join("frontend", "src", "api", "schema.d.ts");

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: isWin });
  if (result.error || result.status !== 0) {
    console.error(`\n${command} ${args.join(" ")} failed.`);
    process.exit(result.status ?? 1);
  }
}

run("uv", ["run", "--quiet", "python", "-m", "backend.openapi", schema]);
run(join("node_modules", ".bin", isWin ? "openapi-typescript.cmd" : "openapi-typescript"), [schema, "-o", types]);
console.log(`Wrote ${schema} and ${types}`);
