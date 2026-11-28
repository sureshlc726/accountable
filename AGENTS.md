# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what Accountable is and how it's built, as it stands today. Read this first. It's the source of truth for the product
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
- When a change is done, update `docs/spec.md` so it describes the whole product, including what the change added.

## Checks

- `npm run check` must pass before a piece of work is called done. It runs Prettier, ESLint, ruff, tsc, ty, gitleaks and every test, with unit test coverage of at least 80%.
- `npm run check:quick` runs the same checks without the end-to-end tests, for quicker feedback while working.
- `npm run format` fixes the formatting.
- Fix what the checks find. Never weaken a rule: no suppression comments, no rules switched off or loosened, no lower thresholds. If a rule doesn't suit the project, ask first.

Update `docs/STATUS.md` when you finish a piece of work
