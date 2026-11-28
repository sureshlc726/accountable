#!/usr/bin/env node
// PreToolUse hook: stops Claude Code from changing .env, which holds local secrets.
// - Edit, Write, MultiEdit and NotebookEdit are blocked when the file is named .env.
// - A shell command can write a file in too many ways to tell a read from a write, so any
//   Bash command that names .env is blocked. Reading .env is already denied in settings.json.
// Files such as .env.example are not affected.
import { basename } from "node:path";

const ENV_IN_COMMAND = /(^|[\s"'=/<>|;&(`\\,])\.env($|[\s"'<>|;&)`\\,])/;

function blockedReason({ tool_name: tool, tool_input: input = {} }) {
  if (tool === "Bash") {
    return ENV_IN_COMMAND.test(input.command ?? "") ? "Bash commands that name .env are blocked." : null;
  }
  const path = input.file_path ?? input.notebook_path ?? "";
  return basename(path) === ".env" ? `${tool} on .env is blocked.` : null;
}

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const reason = blockedReason(JSON.parse(raw));
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `${reason} .env holds local secrets and is never changed by the coding agent. Ask the user to change it.`,
      },
    }),
  );
}
