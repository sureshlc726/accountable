# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what Accountable is and how it's built, as it stands today: a short summary of the whole product, with an index of the area files. Read this first. Together with the area files, it's the source of truth for the product
- `docs/specs/<area>.md`: the detail of the spec, one file per product area, such as `docs/specs/deals.md`. After `docs/spec.md`, read only the area files the current change touches; the index in `docs/spec.md` says which file holds what
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding:
  - `intent.md`: what the change is for
  - `plan.md`: how it will be built
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change
- `docs/STATUS.md`: what's done so far, and how to run the app
- `docs/REVIEW.md`: the review policy

## Changes

- Find the current change with `git branch --show-current`, and read only that change's folder. The other folders are history: don't read them.
- If the current branch has no folder, there's no change intent to work from.
- Keep the spec up to date in the same change: update every area file in `docs/specs/` that the change affects, and `docs/spec.md` when its summary or index changes (such as a new area file), so that together they describe the whole product, including what the change added.
- Describe every end-to-end test the change adds or changes in the end-to-end row of `docs/specs/quality.md` §3, not just some of them. Before calling Build done, compare `git diff main -- e2e/ | grep -E '^\+\s*test\('` with that row.
- The by-eye pass in `docs/specs/quality.md` §3 needs a person: your own by-eye pass doesn't replace it. At the end of Build, ask the person to do it, and record what they found in `docs/STATUS.md`. A change isn't ready to merge until it's recorded.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checks

- `npm run check` must pass before a piece of work is called done. It runs Prettier, ESLint, ruff, tsc, ty, gitleaks and every test, with unit test coverage of at least 80%.
- `npm run check:quick` runs the same checks without the end-to-end tests, for quicker feedback while working.
- `npm run format` fixes the formatting.
- Fix what the checks find. Never weaken a rule: no suppression comments, no rules switched off or loosened, no lower thresholds. If a rule doesn't suit the project, ask first.

## Hooks

- **Git pre-commit** (lefthook, `lefthook.yml`): formats the staged files and puts them back in the commit, then runs ESLint, ruff check, tsc, ty and gitleaks. Tests are left to `npm run check`. Don't skip it with `--no-verify`.
- **Claude Code** (`.claude/settings.json`, scripts in `.claude/hooks/`):
  - When you finish a turn, `npm run check:quick` runs. If it fails, the failures come back to you once to fix; after that you're allowed to stop.
  - Any edit to `.env` is blocked, and so is any shell command whose text names `.env`. Ask the user to change it. To edit a doc that mentions it, use the Edit tool rather than a shell command.

## Subagents

In `.claude/agents/`. Both report and change nothing:

- **reviewer**: reviews a branch, a commit or a range against `docs/REVIEW.md`. Use it at Deploy.
- **ui-check**: checks the running app in the browser against the brand skill and the spec (`docs/spec.md` and its area files). Start the app first.

Update `docs/STATUS.md` when you finish a piece of work
