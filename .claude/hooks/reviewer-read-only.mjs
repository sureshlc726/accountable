#!/usr/bin/env node
// PreToolUse hook for the reviewer subagent: lets its Bash run only commands that read.
// A subagent's tool list can't narrow Bash to some commands, so this hook does it.
// - Each command in a pipeline or && chain must be on the allowlist below.
// - Redirection to a file, command substitution, subshells and backgrounding are refused,
//   since each can write or run something the allowlist never sees.
// - Flags that make an allowed command write or run another program are refused.
// Allowed commands go on to Claude Code's usual permission checks.

const READ_ONLY_GIT = new Set([
  "blame",
  "cat-file",
  "describe",
  "diff",
  "diff-tree",
  "for-each-ref",
  "grep",
  "log",
  "ls-files",
  "ls-tree",
  "merge-base",
  "name-rev",
  "rev-list",
  "rev-parse",
  "shortlog",
  "show",
  "status",
]);

// git branch only lists: any other argument would create, rename or delete a branch.
const GIT_BRANCH_LISTING_FLAGS = new Set(["--show-current", "-a", "--all", "-r", "--remotes", "-v", "-vv", "--list"]);

const GIT_WRITING_FLAGS = [/^--output(=|$)/, /^-O/, /^--open-files-in-pager/];

// Each command maps to the flags that would make it write a file or run another program.
const READ_ONLY_COMMANDS = {
  basename: [],
  cat: [],
  comm: [],
  cut: [],
  diff: [],
  dirname: [],
  du: [],
  echo: [],
  file: [],
  find: [/^-(delete|exec|execdir|ok|okdir|fprint|fprint0|fprintf|fls)$/],
  grep: [],
  head: [],
  ls: [],
  pwd: [],
  realpath: [],
  rg: [/^--pre(=|$)/, /^--pre-glob(=|$)/],
  sort: [/^-o/, /^--output(=|$)/],
  stat: [],
  tail: [],
  tr: [],
  tree: [/^-o$/],
  wc: [],
};

const SAFE_REDIRECTS = new Set(["2>&1", "2>/dev/null", ">/dev/null", "&>/dev/null"]);

const isSubstitution = (line, i) => line[i] === "`" || line.startsWith("$(", i);

function endWord(state) {
  if (state.word) state.segments.at(-1).push(state.word);
  state.word = "";
}

// Inside quotes everything is text, except that double quotes still run $(...) and `...`.
function readQuoted(line, i, state) {
  if (line[i] === state.quote) state.quote = null;
  else if (state.quote === '"' && isSubstitution(line, i)) return { refused: "command substitution" };
  state.word += line[i];
  return { skip: 0 };
}

function readUnquoted(line, i, state) {
  const char = line[i];
  if (isSubstitution(line, i)) return { refused: "command substitution" };
  if (char === "(" || char === ")") return { refused: "subshells" };
  if (char === "'" || char === '"') state.quote = char;
  if (char === "\\") {
    state.word += char + (line[i + 1] ?? "");
    return { skip: 1 };
  }
  if (char === "|" || char === ";" || char === "\n" || line.startsWith("&&", i)) {
    endWord(state);
    state.segments.push([]);
    return { skip: line.startsWith("||", i) || line.startsWith("&&", i) ? 1 : 0 };
  }
  if (/\s/.test(char)) endWord(state);
  else state.word += char;
  return { skip: 0 };
}

// Splits a command line into segments joined by |, ||, && or ;, keeping quoted text whole.
// Returns { segments } or { refused } when the line holds something the hook won't allow.
function splitCommandLine(line) {
  const state = { segments: [[]], word: "", quote: null };
  for (let i = 0; i < line.length; i++) {
    const step = state.quote ? readQuoted(line, i, state) : readUnquoted(line, i, state);
    if (step.refused) return { refused: step.refused };
    i += step.skip;
  }
  if (state.quote) return { refused: "an unclosed quote" };
  endWord(state);
  return { segments: state.segments.filter((segment) => segment.length > 0) };
}

function unquote(word) {
  return word.replace(/^(['"])(.*)\1$/s, "$2");
}

function redirectionProblem(words) {
  for (const word of words) {
    if (SAFE_REDIRECTS.has(word)) continue;
    if (/^[^'"]*[<>]/.test(word)) return `redirection (${word})`;
    if (word === "&" || /&$/.test(word)) return "running in the background";
  }
  return null;
}

function gitProblem(args) {
  const [subcommand, ...rest] = args.filter((arg) => !SAFE_REDIRECTS.has(arg));
  if (subcommand === "--no-pager") return gitProblem(args.slice(1));
  if (subcommand === "branch") {
    const other = rest.find((arg) => !GIT_BRANCH_LISTING_FLAGS.has(arg));
    return other === undefined ? null : `git branch ${other}`;
  }
  if (!READ_ONLY_GIT.has(subcommand)) return `git ${subcommand ?? "with no subcommand"}`;
  const writingFlag = rest.find((arg) => GIT_WRITING_FLAGS.some((flag) => flag.test(unquote(arg))));
  return writingFlag ? `git ${subcommand} ${writingFlag}` : null;
}

function segmentProblem(words) {
  const redirection = redirectionProblem(words);
  if (redirection) return redirection;
  const [command, ...args] = words.map(unquote);
  if (command === "git") return gitProblem(args);
  const writingFlags = READ_ONLY_COMMANDS[command];
  if (!writingFlags) return command;
  const writingFlag = args.find((arg) => writingFlags.some((flag) => flag.test(arg)));
  return writingFlag ? `${command} ${writingFlag}` : null;
}

function refusalReason(commandLine) {
  const { segments, refused } = splitCommandLine(commandLine);
  if (refused) return refused;
  for (const words of segments) {
    const problem = segmentProblem(words);
    if (problem) return problem;
  }
  return null;
}

function deny(problem) {
  const allowed = ["git " + [...READ_ONLY_GIT].join("/"), "git branch --show-current", ...Object.keys(READ_ONLY_COMMANDS)];
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          `The reviewer only runs commands that read, and this one has ${problem}. ` +
          `Allowed: ${allowed.join(", ")}, joined by pipes or &&. Use Read and Grep for files.`,
      },
    }),
  );
}

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const { tool_name: tool, tool_input: input = {} } = JSON.parse(raw);
if (tool === "Bash") {
  const problem = refusalReason(input.command ?? "");
  if (problem) deny(problem);
}
