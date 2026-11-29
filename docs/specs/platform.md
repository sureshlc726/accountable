# Spec: Platform

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements

### Running it (§1.1)

- **R-RUN-1** `npm run dev`, run from the repo root, works on Mac, Linux and Windows. On the first run it installs whatever is missing: npm packages for the root and the frontend, and Python packages through `uv sync`. It then starts the backend and the frontend, prints the address, and opens the browser on the dashboard. `ACCOUNTABLE_NO_OPEN=1` stops it opening the browser.
- **R-RUN-2** The backend keeps its data in a SQLite file at `data/accountable.db`.
  - Each time it starts, it applies any database migrations not yet applied, so a newer version of the app can update an existing database without losing data.
  - If the file didn't exist, it fills the new database with sample data.
  - The `data/` folder is ignored by git.
- **R-RUN-3** `npm run seed` applies any pending migrations, then deletes everything and loads fresh sample data, dated relative to the day it runs. It replaces the data in place, so it works while `npm run dev` is running; the browser shows the new data after a refresh. It also works on a fresh clone, running `uv sync` first if needed.
- **R-RUN-4** `npm test` runs the backend, frontend and end-to-end tests, in that order, and fails if any test fails. The tests use their own database files, chosen through the `ACCOUNTABLE_DB` environment variable, so running them never touches `data/accountable.db`.
- **R-RUN-5** Once dependencies are installed, nothing is loaded from the internet: no fonts, scripts, images or APIs. The brand fonts are bundled from Fontsource npm packages, never loaded from fonts.googleapis.com.
- **R-RUN-6** `docs/STATUS.md` explains how to install Node.js and uv, and lists the commands.
- **R-RUN-7** The backend answers only requests addressed to `localhost` or `127.0.0.1`. Any other Host header gets a 400, which stops a web page from reaching the app by DNS rebinding.
- **R-RUN-8** `npm run check` runs every quality check and then every test, and fails if any of them fails. `npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting. The checks are:
  - Prettier and ESLint (typescript-eslint, React Hooks and jsx-a11y recommended rules) for the frontend, the end-to-end tests and the Node scripts,
  - ruff format and ruff check (ruff's default rules) for the backend,
  - at most 15 cyclomatic complexity per function: ESLint's `complexity` rule and ruff's C901,
  - tsc for the frontend and ty for the backend,
  - gitleaks over the repo's files and its git history, allowing the git-ignored `.env`. Wherever gitleaks runs (here, the pre-commit hook and CI) it lists each leak with its file, line and rule, and its commit when it's in the history, with the secret itself redacted,
  - unit test coverage of at least 80%: lines, statements, functions and branches in Vitest, and lines with branches in pytest.

  No rule is weakened in the code. The three places where a rule can't fit are approved by the product owner: `any` for TanStack Table's column types and the React Compiler's `incompatible-library` warning on `useReactTable` (both in `DataTable.tsx`, each with a disable comment that gives the reason), and Playwright's `async ({}, use)` fixtures (ESLint's own `allowObjectPatternsAsParameters` option, for `e2e/` only).
- **R-RUN-9** Hooks run the checks automatically:
  - A git pre-commit hook, set up by `npm install` through lefthook (`lefthook.yml`), formats the staged files with Prettier and ruff format and puts them back in the commit. It then runs ESLint, ruff check, tsc, ty and gitleaks on the staged changes, and refuses the commit if any fail. It doesn't run the tests, so it stays quick.
  - Claude Code runs `npm run check:quick` when it finishes a turn (`.claude/hooks/check-on-stop.mjs`). If that fails, the failures go back to it to fix, once.
  - Claude Code can't edit `.env`, or run a shell command that names it (`.claude/hooks/protect-env.mjs`).
- **R-RUN-10** GitHub Actions runs CI on every push to any branch (`.github/workflows/ci.yml`), in one job named `check`, with no secrets:
  - It installs gitleaks and scans the repo's files and git history first, before anything else is installed, so a leaked secret fails the run straight away.
  - It then installs Node and uv, and runs `npm run check:quick`: every quality check and every test except the end-to-end tests. The end-to-end tests run locally, in `npm run check`, which must pass before a piece of work is called done.
- **R-RUN-11** Two Claude Code subagents in `.claude/agents/` help check a change. Neither changes code, and both run on Sonnet:
  - **reviewer** (`reviewer.md`) reviews a branch, a commit or a range against `docs/REVIEW.md`, one pass at a time, and reports its findings by the policy's severities. It has Read, Grep, Glob and Bash. A hook in its file (`.claude/hooks/reviewer-read-only.mjs`) lets its Bash run only commands that read, such as `git diff`, `git log`, `git show`, `git grep`, `grep` and `find`, and refuses redirection to a file, command substitution and flags that write or run another program.
  - **ui-check** (`ui-check.md`) opens the running app with the Playwright MCP server (`.mcp.json`), screenshots each page in light and dark mode, and checks it against the brand skill (preloaded) and the spec. It saves the screenshots in `.playwright-mcp/`, which git ignores. It has Read, Grep, Glob and the Playwright tools that look and click, with no Bash, so it can't start the app. It opens dialogs but never saves, deletes or moves anything.

## Design

### Architecture (§2.1)

```
browser ──> Vite dev server (5173) ──/api proxy──> FastAPI (8000) ──> SQLite (data/accountable.db)
```

- **Frontend** (`frontend/`): React, TypeScript and Vite. It is a single-page app with client-side routing. Data is fetched and cached with TanStack Query, and every save invalidates the queries it affects, so totals and the dashboard stay correct. A delete doesn't refetch the deleted record's own queries.
- **Backend** (`backend/`): FastAPI with Pydantic v2 models for requests and responses, and SQLAlchemy Core for all database work.
  - **Modules:** the code is grouped by business area, not by layer. Shared plumbing lives in `backend/core/`. The CRM lives in `backend/crm/`, with one folder per record type, each holding its tables, schemas, service, router and tests. Future areas, such as invoicing, go beside `crm/` without touching it.
  - **Services:** business rules live in each module's service, not in the route handlers:
    - default probabilities,
    - the close date on Won or Lost,
    - stage-change entries,
    - delete rules,
    - card positions.
  - **Migrations:** the database structure is managed with Alembic, starting from the very first table. The app applies pending migrations at start-up and never uses `create_all()` on a real database.
  - **Clock:** `backend/core/clock.py` is the only code that reads the clock (R-REC-6).
    - It gives the current UTC time, and "today" in a given time zone. Today, that zone is the computer's; `ACCOUNTABLE_TZ` overrides it.
    - Tests can fix the date with `ACCOUNTABLE_TODAY`.
    - Timestamps are stored in UTC, so the app can later work out each user's "today" in their own time zone.
  - **Local only:** Starlette's `TrustedHostMiddleware` allows only `localhost` and `127.0.0.1` (R-RUN-7).
- **API types:**
  - The frontend's TypeScript types are generated from the backend's OpenAPI schema with `npm run gen:api`, and committed.
  - A backend test fails if the committed schema doesn't match the running app.
  - The frontend type check fails if the code doesn't match the types.
  - Nothing is shared between the two apps by file, so they can later be deployed separately.
- **Dev runner** (`scripts/dev.mjs`): a plain Node script with no dependencies.
  1. It runs `npm install` if `node_modules` is missing or out of date, and runs `uv sync`.
  2. It then starts `uv run uvicorn backend.main:app --port 8000`, and `npm run dev -w frontend` once the backend answers.
  3. Output from both is prefixed with their names, and stopping the script stops both.

  It uses `npm.cmd` and `taskkill` on Windows, and runs the same way on every OS.
- **Check runner** (`scripts/check.mjs`): a plain Node script with no dependencies, behind `npm run check` and `npm run check:quick` (R-RUN-8). It runs every check even after one fails, prints a pass or fail summary, and exits non-zero if any failed. Its settings live in `eslint.config.mjs`, `.prettierrc.json` and `.prettierignore`, `.gitleaks.toml`, the `[tool.ruff]`, `[tool.coverage]` and `[tool.ty]` sections of `pyproject.toml`, and the `coverage` block in `frontend/vite.config.ts`.

### Libraries (§2.2)

| Need | Library |
|---|---|
| Routing | React Router |
| Server data | TanStack Query |
| Tables (sort, filter, paginate) | TanStack Table |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts | Recharts |
| Forms and validation | React Hook Form + Zod |
| Dialogs, menus, selects | Radix UI primitives |
| Row tooltips | CSS only (`Tip` and `.tip` in `global.css`), so tables with many rows stay fast |
| Toasts | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts, bundled | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` |
| Styling | CSS Modules plus a global `tokens.css` of brand tokens |
| Light and dark mode | No library: a `data-theme` attribute on `<html>`, the light and dark values in `tokens.css`, and localStorage |
| Backend | FastAPI, Uvicorn, SQLAlchemy 2 (Core), Pydantic 2, pydantic-settings |
| Database migrations | Alembic, in batch mode so table changes work on SQLite |
| API types and client | openapi-typescript (generates types from the backend's OpenAPI schema) and openapi-fetch (a typed fetch client built on them) |
| Tests | Vitest + Testing Library, pytest + FastAPI TestClient, Playwright Test on Playwright's own Chromium; `npm run test:e2e:chrome` runs them in the installed Google Chrome |
| Coverage | `@vitest/coverage-v8`, pytest-cov |
| Formatting and linting | Prettier; ESLint 9 with typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y and eslint-config-prettier (ESLint 9, because jsx-a11y doesn't support 10 yet); ruff |
| Type checks | tsc; ty |
| Secret scanning | gitleaks, installed separately (see `docs/STATUS.md`) |

### Frontend structure (§2.7)

```
frontend/src/
  App.tsx, main.tsx  routes and start-up
  api/
    openapi.json  the backend's schema, written by `npm run gen:api` (generated, committed)
    schema.d.ts   types generated from it (generated, committed)
    types.ts      friendly names for the generated types
    client.ts     openapi-fetch client, plain error messages
    queries.ts    query keys, hooks, and which queries each save invalidates
    meta.tsx      loads `GET /meta` once and provides today, the time zone, stages and probabilities
  components/     AppShell, TopBar, PageHeader, RecordLayout, DataTable, Display (Money,
                  DateText, StagePill, StatusPill, LatePill, placeholders), ConfirmDelete,
                  FormDialog, Timeline, ActivityForm, Combobox, Tip, NotFound, ThemeToggle
  features/
    dashboard/    DashboardPage, Charts (RevenueChart, WonLostChart, Funnel), FollowUps,
                  RecentActivity, RecordContext
    organizations/ list, page, form
    contacts/     list, page, form
    deals/        list, page, form
    pipeline/     PipelinePage, Board and columns (dnd-kit), DealCard, moveCard
  lib/            money and date formatting, late, followUps, forms, stageStyles (tokens per
                  stage and status), theme (reads, saves and applies the mode)
  styles/         tokens.css (light and dark values), global.css, fonts.ts
  test/           Vitest setup, render helper, fixtures, and readers for tokens.css and the app's
                  source (used by the token and contrast tests)
frontend/index.html  a few lines of inline script that apply the saved mode before the app loads
```

### Backend structure (§2.8)

```
backend/
  main.py             app factory: allows only local Host headers, mounts each module's
                      router under /api; at start-up applies migrations and seeds a new database
  registry.py         imports every module's tables onto the shared MetaData
  openapi.py          writes the OpenAPI schema for `npm run gen:api`
  conftest.py         shared pytest fixtures
  core/               plumbing every module uses, with no business rules
    settings.py       ACCOUNTABLE_DB, ACCOUNTABLE_TODAY (tests only), ACCOUNTABLE_TZ
    clock.py          now_utc(), today(tz); the only code that reads the clock
    db.py             engine, shared MetaData with naming convention, pragmas, transactions
    deps.py           FastAPI dependencies for the engine and the clock
    types.py          UtcDateTime column type, which refuses times with no zone
    fields.py         trimming text, email check, plain field messages
    errors.py         error responses, field-level validation errors
    migrate.py        upgrade_to_head(), used at start-up, by the seed and by tests
    tests/
  crm/                the sales CRM
    router.py         gathers the CRM routers
    stages.py         stages, order, default probabilities, open and closed
    meta.py           GET /api/meta
    organizations/    tables.py  schemas.py  service.py  router.py  tests/
    contacts/         tables.py  schemas.py  service.py  router.py  tests/
    deals/            tables.py (deals, stage_changes)  schemas.py
                      service.py (incl. move)  router.py  tests/
    activities/       tables.py  schemas.py  service.py  router.py  tests/
    timeline.py       builds contact and deal timelines from activities and stage changes
    dashboard/        schemas.py  service.py  router.py  tests/
    tests/            cross-module tests: deletes, timelines, stages and meta
  seed/               __main__.py (`python -m backend.seed`), build.py, data.py, tests/
  migrations/         Alembic env.py and versions/, starting at 0001_initial.py
  tests/              whole-app tests: API, health and hosts, migrations, OpenAPI schema
alembic.ini           at the repo root, points at backend/migrations
```

**Rules for modules:**
- A module may use `core/` and the public functions of another module's service. It may not reach into another module's tables, except through a foreign key.
- Tests sit next to the code they test. pytest finds them under `backend/`.
