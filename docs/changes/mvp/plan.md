# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, to meet `docs/changes/mvp/intent.md`. Requirement IDs such as R-PIPE-3 refer to the spec. The chosen look is in `docs/mockups/final/`.

No code exists yet. The repo holds only docs, the course material and a `.gitignore`.

The structure is meant to last beyond the MVP, as the product grows into a Business OS, moves to Supabase and Render, and gains a sales team:
- **Migrations:** the database structure is managed from the very first table.
- **Modules:** the backend is grouped by business area.
- **Generated types:** the frontend's API types are generated from the backend.
- **UTC:** timestamps are stored in UTC.
- **No test code in the app:** nothing used only by tests ships inside it.

## 1. Files that change

Everything below is new, except `.gitignore` and `docs/STATUS.md`. `README.md` is not touched. Files marked *generated* are written by a command and committed. They are never edited by hand.

### Repo root

| File | What it's for |
|---|---|
| `package.json` | npm workspace with `frontend/`. Scripts:<br>• `dev`, `test`, `seed`, `gen:api`,<br>• `test:backend`, `test:frontend` and `test:e2e`, which `test` runs in that order, stopping at the first failure |
| `package-lock.json` | Locked npm versions |
| `pyproject.toml`, `uv.lock` | Python 3.12 project.<br>• Runtime: FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2, pydantic-settings, Alembic.<br>• Dev group: pytest, httpx.<br>• pytest is set to find tests under `backend/` |
| `.python-version` | `3.12`, so uv picks the right Python |
| `alembic.ini` | Points Alembic at `backend/migrations` |
| `.gitignore` | Add `data/` |
| `scripts/dev.mjs` | Dev runner with no dependencies (R-RUN-1). It installs what's missing, starts both servers, prefixes their output and stops both on Ctrl+C |
| `scripts/seed.mjs` | Runs `uv sync` if needed, then `uv run python -m backend.seed`, so `npm run seed` also works on a fresh clone |
| `scripts/gen-api.mjs` | Runs `uv run python -m backend.openapi` to write `frontend/src/api/openapi.json`, then openapi-typescript to write `schema.d.ts` |
| `playwright.config.ts` | Runs the e2e tests in parallel, in Playwright's Chromium (a `chrome` project runs them in the installed Google Chrome). Each worker starts its own backend and frontend (`e2e/servers.ts`) with its own database and `ACCOUNTABLE_TODAY=2026-11-27`. *Changed after the build: it first used Chrome with one worker; see `docs/STATUS.md`.* |

### Backend: `backend/core/`, the plumbing with no business rules

| File | What it's for |
|---|---|
| `backend/__init__.py`, `core/__init__.py` | Package markers |
| `core/settings.py` | pydantic-settings:<br>• `ACCOUNTABLE_DB`, default `data/accountable.db`,<br>• `ACCOUNTABLE_TODAY`, an optional fixed date for tests,<br>• `ACCOUNTABLE_TZ`, which defaults to the computer's time zone |
| `core/clock.py` | `now_utc()` and `today(tz)`. The only code that reads the clock (concern 8) |
| `core/db.py` | Engine and one shared `MetaData`, with a naming convention for constraints. Turns on `PRAGMA foreign_keys = ON`, WAL mode and a busy timeout for every connection. Has a transaction helper |
| `core/types.py` | `UtcDateTime` column type: stores ISO 8601 text with `+00:00`, and refuses a time with no zone |
| `core/errors.py` | Error responses as `{"detail": ...}`, and validation errors with field names |
| `core/migrate.py` | `upgrade_to_head()`, run at start-up and by the seed command |
| `core/tests/` | Tests for the clock, the UTC column type and the database pragmas |

### Backend: `backend/crm/`, the sales CRM, one folder per record type

| File | What it's for |
|---|---|
| `crm/__init__.py`, `crm/router.py` | Gathers the CRM routers |
| `crm/stages.py` | Stages, order, default probabilities, open and closed. The single source of truth |
| `crm/meta.py` | `GET /api/meta`: today, the time zone, and the stages with probabilities |
| `crm/timeline.py` | Builds contact and deal timelines (R-PAGE-4, concern 6) |
| `crm/organizations/` | `tables.py`, `schemas.py`, and `service.py` (list with counts, get with contacts and deals, create, update, delete per R-DEL-1). Plus `router.py` and `tests/` |
| `crm/contacts/` | `tables.py`, `schemas.py`, and `service.py` (list, get, create, update, delete per R-DEL-2). Plus `router.py` and `tests/` |
| `crm/deals/` | `tables.py` holds `deals` and `stage_changes`. `schemas.py`. `service.py` has:<br>• list with `is_late`,<br>• create (top of its column, default probability, close date on Won/Lost),<br>• update (R-REC-2, R-REC-3, R-REC-5),<br>• `move()` (R-PIPE-3),<br>• delete (R-DEL-3).<br>Plus `router.py` and `tests/` |
| `crm/activities/` | `tables.py`, `schemas.py`, and `service.py`: create on exactly one of contact or deal, update without changing that record, mark done, delete (R-DEL-4). Plus `router.py` and `tests/` |
| `crm/dashboard/` | `schemas.py`, and `service.py` for key figures, monthly series, funnel, follow-ups and recent activity (R-DASH-1 to 6). Plus `router.py` and `tests/` |

### Backend: app, migrations, seed

| File | What it's for |
|---|---|
| `backend/main.py` | App factory. Mounts `crm.router` under `/api`. At start-up it applies migrations, and seeds the database if the file was new |
| `backend/openapi.py` | Prints the app's OpenAPI schema, for `npm run gen:api` |
| `backend/migrations/env.py`, `script.py.mako` | Alembic setup. Uses the shared `MetaData`, with batch mode on so table changes work on SQLite |
| `backend/migrations/versions/0001_initial.py` | Creates the five tables, constraints and indexes from spec §2.3. Generated from the table definitions, then read and edited by hand |
| `backend/seed/__main__.py`, `build.py`, `data.py` | Sample data relative to `today()`, with a fixed random seed (R-SEED-1 to 5). Uses whichever database `ACCOUNTABLE_DB` names. Applies migrations first, then replaces all data in one transaction |
| `backend/seed/tests/`, `backend/tests/` | Seed tests. App-level tests: migrations, the OpenAPI schema, every route |

### Frontend (`frontend/`)

| File | What it's for |
|---|---|
| `package.json` | Runtime packages:<br>• React, React DOM, React Router,<br>• TanStack Query and Table, dnd-kit, Recharts,<br>• React Hook Form, Zod, Radix primitives, Sonner, Lucide, date-fns,<br>• openapi-fetch, Fontsource packages.<br>Dev packages: Vite, TypeScript, Vitest, Testing Library, jsdom, openapi-typescript |
| `vite.config.ts` | React plugin, and an `/api` proxy whose target comes from `ACCOUNTABLE_API_PORT` (default 8000). Opens the browser on start. Holds the Vitest config |
| `tsconfig.json`, `index.html` | Strict TypeScript, and the app's entry page |
| `src/main.tsx`, `src/App.tsx` | Providers (Query client, router, toaster) and routes (spec §2.6) |
| `src/styles/tokens.css`, `global.css`, `fonts.ts` | Brand tokens from spec §2.5, base styles and focus rings, and the bundled fonts |
| `src/api/openapi.json`, `src/api/schema.d.ts` | *Generated.* The backend's schema and the TypeScript types made from it |
| `src/api/client.ts` | openapi-fetch client. Turns errors into plain messages (R-Q-4) |
| `src/api/queries.ts` | Query keys, hooks for each route, and which queries each save invalidates |
| `src/api/meta.ts` | Loads `GET /meta` once: today, time zone, stages and probabilities |
| `src/lib/money.ts`, `dates.ts`, `late.ts`, `followUps.ts`, `stageStyles.ts` | US$ formatting, full and shortened. Date formatting. `isLate`, using today from `/meta`. Follow-up grouping and order. Stage colors, typed as `Record<Stage, …>` |
| `src/components/` | `AppShell`, `TopBar`, `DataTable`, `StagePill`, `StatusPill`, `Money`, `DateText`, `LatePill`, `ConfirmDelete`, `FormDialog`, `Combobox`, `Timeline`, `ActivityForm`, `Skeleton`, `PageHeader`, `NotFound` |
| `src/features/organizations/` | `OrganizationsPage`, `OrganizationPage`, `OrganizationForm` |
| `src/features/contacts/` | `ContactsPage` (with status chips), `ContactPage`, `ContactForm` |
| `src/features/deals/` | `DealsPage`, `DealPage`, `DealForm`. The form handles probability and close date on a stage change |
| `src/features/pipeline/` | `PipelinePage`, `Board`, `Column`, `DealCard`, `BoardSummary`. Plus `moveCard.ts`, the pure function that reorders cards and works out totals for the instant update |
| `src/features/dashboard/` | `DashboardPage`, `KeyFigures`, `RevenueChart`, `WonLostChart`, `Funnel`, `FollowUps`, `RecentActivity` |
| `src/**/*.test.ts(x)` | Vitest tests (see Proof) |

### End-to-end tests

| File | What it's for |
|---|---|
| `e2e/fixtures.ts` | Shared Playwright fixture. Before each test it runs `uv run python -m backend.seed` against `data/e2e.db`, with the same fixed day as the servers. It fixes the browser clock to that day. It fails the test on any console error or warning, and on any request that doesn't go to localhost |
| `e2e/*.spec.ts` | End-to-end tests (see Proof) |

### Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | How to install Node.js and uv on Mac, Linux and Windows. The commands, the address and the port numbers. How to add a migration and regenerate API types. Progress after each phase |

## 2. Order of work

Each phase ends with its tests passing through `npm test` and a line in `docs/STATUS.md`. A phase starts only when the one before it is green. The backend comes first, so the frontend is built against real routes and generated types, not mocks.

### Phase 0: Skeleton, commands and foundations

1. **Project files:**
   - Write root `package.json` (workspace, scripts), `pyproject.toml`, `.python-version` and `alembic.ini`.
   - Add `data/` to `.gitignore`.
2. **Dev runner (`scripts/dev.mjs`):**
   - Check for Node 24 or later and uv, and print plain install steps if either is missing.
   - Run `npm install` if `node_modules` is missing or older than `package-lock.json`, then run `uv sync`.
   - Check that ports 8000 and 5173 are free, and say so plainly if not.
   - Start both servers. On Windows, use `npm.cmd` and stop the whole process tree on exit.
3. **Backend foundations:** write `core/`:
   - settings and clock,
   - `db.py` with the naming convention,
   - the UTC column type and error handling,
   - `migrate.py`, with Alembic set up but no tables yet.

   Write `main.py` with `GET /api/health`, and `backend/openapi.py`.
4. **Generated API types:** write `scripts/gen-api.mjs`, and run it once so the frontend has generated types for the health route.
5. **Frontend app:** a minimal Vite React app that calls the health route through the typed client.
6. **Test runners:** set up pytest, Vitest with `tsc --noEmit`, and Playwright, each with a smoke test. Write `playwright.config.ts` and `e2e/fixtures.ts`.
7. **Docs:** write the install and run steps in `docs/STATUS.md`.

**Done when:**
- `npm run dev` on a fresh clone installs everything, opens the browser and shows the health check.
- `npm test` runs all three suites and passes.
- Editing a route without running `gen:api` makes `npm test` fail.

### Phase 1: CRM records and business rules (backend)

1. Write `crm/stages.py` and `crm/meta.py`.
2. Write the table definitions for all four modules. Then generate `0001_initial.py` from them, read it, and edit it by hand where needed.
3. Build the modules in this order, each with its schemas, service, router and tests:
   1. organizations,
   2. contacts,
   3. deals: create, update, delete, then `move()`,
   4. activities.
4. Write `crm/timeline.py` and the two timeline routes.
5. Run `npm run gen:api`.

**Done when:** the backend unit tests for records, rules, deletes, moves, timelines, migrations and the API pass (Proof §4.1). This phase holds most of the intent's rules, so it's tested hardest.

### Phase 2: Sample data and dashboard figures (backend)

1. Write `backend/seed/`:
   - dates relative to `today()` and a fixed random seed,
   - stage-change history that follows each deal's path,
   - migrations applied first, then everything replaced in one transaction.
2. Seed a new database on first start, and add `scripts/seed.mjs` and `npm run seed`.
3. Write the `crm/dashboard/` module, then run `npm run gen:api`.

**Done when:**
- The seed and dashboard tests pass.
- `npm run seed` works while `npm run dev` is running.

### Phase 3: Frontend foundation

1. Set up tokens, global styles and bundled fonts. Check in the network panel that no request leaves localhost.
2. Build `AppShell` and `TopBar` to match `docs/mockups/final/`, add the routes, and add the "Page not found" page.
3. Write the typed client, the query hooks and keys, `meta.ts`, and plain error messages.
4. Build the shared components:
   - `Money`, `DateText`, `StagePill`, `StatusPill`, `LatePill`, `Skeleton`,
   - `FormDialog`, `ConfirmDelete`, `Combobox`,
   - `DataTable`, built on TanStack Table: search, sort, 25 rows per page and the row count.
5. Write `lib/` and its tests: money, dates, `isLate`, stage styles.

**Done when:** the `lib/` and component unit tests and the type check pass, and the shell matches the mockup by eye.

### Phase 4: Organizations, contacts, deals and timelines

1. **Organizations:** table, page, form and delete confirmation with counts of linked records. "Add contact" and "Add deal" from the page come with the organization filled in.
2. **Contacts:** table with status chips, page with organization, deals and timeline, form, and delete.
3. **Deals:** table with the Late label, page, form and delete.
   - In the form, picking a stage fills in its probability.
   - Picking Won or Lost fills in today's date, taken from `/meta`.
   - Only changed fields are sent.
4. **Timeline and the activity form:** log, edit, delete, mark done and not done. Stage-change entries show and can't be edited. Times are shown in local time.

**Done when:** the form and table unit tests pass, and `tables.spec.ts`, `records.spec.ts` and `timeline.spec.ts` pass.

### Phase 5: Pipeline board

1. Build the board layout from the final mockup:
   - tinted column headers,
   - "Add deal" under each header,
   - compact cards,
   - the four summary chips,
   - columns that scroll on their own.
2. Add the late-card tint (R-PIPE-8) and the Late count.
3. Add drag and drop with dnd-kit, using pointer and keyboard sensors and screen-reader announcements.
   - `moveCard.ts` is a pure function and unit-tested.
   - When a card is dropped, the board and totals update first. Then the move is saved through `POST /deals/{id}/move`. If the save fails, the card goes back and an error toast explains why.
4. "Add deal" in a column opens the form with that stage set, and the new card appears at the top.

**Done when:** the `moveCard` and card unit tests pass, and `pipeline.spec.ts` passes, including a reload after each kind of move.

### Phase 6: Dashboard

1. Build the key figures panel, the revenue line chart and the won/lost bar chart in Recharts, with titles and text summaries.
2. Build the stepped funnel, the follow-ups list with Overdue and Next 7 days groups and a done checkbox, and the recent activity timeline.
3. Invalidate the dashboard query after every save, so R-DASH-7 holds.

**Done when:** the dashboard unit tests pass, `dashboard.spec.ts` passes, and the screen matches `docs/mockups/final/dashboard.png` by eye.

### Phase 7: Whole-app checks and hand-over

1. Write `smoke.spec.ts`, `offline.spec.ts` and `seed.spec.ts`. Run the full `npm test`.
2. Do a quality pass:
   - keyboard use on every screen, focus rings, contrast,
   - page load times with the full sample data (R-Q-2),
   - empty states and error toasts.
3. **Upgrade check:** copy a database made by the seed, start the app on it, and confirm it opens with the data intact and nothing left to migrate.
4. Do the by-eye pass for success criterion 8 (Proof §4.4).
5. Make sure `docs/STATUS.md` has the final run steps, how to add a migration, the results of the by-eye pass and anything left over.

## 3. Risks

| # | Risk | Why it matters | What we'll do |
|---|---|---|---|
| 1 | **The one command on Windows and Linux.** Only a Mac is available here | R-RUN-1 promises all three. Spawning `npm` and `uv` and stopping child processes differ on Windows | Keep `dev.mjs` to plain Node APIs: `npm.cmd` on win32, `taskkill /T` to stop the process tree, no shell-specific syntax in scripts. Record in `STATUS.md` that Windows and Linux are untested until someone runs them there |
| 2 | **First run needs the internet.** `npm install` and `uv sync` download packages, and uv may download Python 3.12 | The intent says no internet "to use". Setup is the one exception, as decided in concern 1 | `dev.mjs` says what it's installing and why, and gives a plain message if a download fails. After that, nothing is fetched (`offline.spec.ts`) |
| 3 | **Migrations on SQLite.** SQLite can't change most column definitions in place. Alembic's auto-generated scripts miss some changes | A careless migration could lose the salesperson's data the first time the app is upgraded | Batch mode on from the start. Every generated migration is read and edited by hand. A test checks that the migrated database matches the table definitions. Phase 7 includes an upgrade check on a copy of real data |
| 4 | **Dates and time zones.** Late deals, overdue follow-ups, the last 12 months, Won/Lost close dates and the seed all depend on "today" and on month boundaries | Tests could pass one day and fail the next. The backend and the browser could disagree. Hosted later, users in different zones would see different "todays" | One clock in `core/clock.py`, which tests can fix. The browser takes today from `/meta`, so it never asks its own clock. Timestamps are UTC with the zone saved, and calendar dates have no zone. Tests cover the first and last day of a month and of the year, and a time just before midnight UTC |
| 5 | **Generated types going stale.** Someone changes a route and forgets `npm run gen:api` | The frontend would build against an old API and break at runtime | A backend test compares the committed `openapi.json` with the running app. `tsc --noEmit` is part of `npm test` |
| 6 | **Module boundaries wearing down.** It's tempting to query another module's tables directly | The structure stops paying off when ERP modules arrive | The rule is written in spec §2.8. Cross-module needs go through service functions, such as the timeline calling the activities and deals services. It's checked during review |
| 7 | **Drag and drop.** dnd-kit across six columns, keeping card positions, and saving after the board has already updated | It's the hardest UI to get right and the easiest to make flaky in Playwright | Position rules live in one backend `move()`, tested on their own. The frontend reorder is a pure `moveCard()`, unit-tested. In e2e, the mouse moves in small steps so dnd-kit picks up the drag, and one test uses the keyboard instead |
| 8 | **Hand-set probability.** The form could send the probability on every save, which would wipe out the default on a stage change, or keep an old hand-set value | Breaks R-REC-2 quietly | The form sends only fields that changed. The backend rule is tested for all four cases: stage only, probability only, both, and neither |
| 9 | **SQLite foreign keys and locking.** The pragma is off by default, and the seed can run while the app or the tests are using the file | Deletes could leave orphan rows, or the seed could fail with "database is locked" | Turn the pragma on for every connection, and also apply the delete rules in the services. WAL mode, a busy timeout, and seeding in a single transaction |
| 10 | **End-to-end tests are slower without a reset route.** Each test starts the seed command, which takes about a second | A slower `npm test` | One worker and about 30 tests keep the overhead to under a minute. That's worth it to keep code used only by tests out of the deployed app |
| 11 | **Console warnings from libraries.** R-Q-1 forbids warnings, and React or chart libraries sometimes print them | Every e2e test fails on any console message | Pin versions that work together with the current React. Find and fix warnings in Phases 3 and 6, rather than at the end |
| 12 | **Fonts or other files loaded from the internet.** For example, a library or CSS pulling a CDN font | Breaks R-RUN-5 and concern 1 | Fontsource only. The e2e fixture fails any request that doesn't go to localhost |
| 13 | **Volume.** 150 contacts, 120 deals and about 400 activities | Slow tables or a slow board would fail R-Q-2 and the intent's "holds up with real volume" | Fetch whole lists once and work in the browser (spec §2.4). Paginate tables. Measure each page's load in Phase 7 against the full seed |
| 14 | **Criterion 8 can't be automated.** | Tests passing could be mistaken for "done" | Phase 7 includes the by-eye pass, recorded in `STATUS.md`, before anyone calls the MVP done |

## 4. Proof

`npm test` runs everything below and fails if any test fails. Tests use their own database files and a fixed "today" of 2026-11-27, so they never touch `data/accountable.db`.

### 4.1 Backend unit tests (pytest, next to the code under `backend/`)

| File | What it proves |
|---|---|
| `core/tests/test_clock.py` | `today()` respects `ACCOUNTABLE_TODAY` and the time zone. `now_utc()` is always in UTC. A moment just before midnight UTC gives the right local day |
| `core/tests/test_types.py` | `UtcDateTime` stores `+00:00`, reads back a time with a zone, and refuses a time with no zone |
| `core/tests/test_db.py` | Foreign keys and WAL are on for every connection. Constraint names follow the naming convention |
| `tests/test_migrations.py` | Upgrading an empty database to the latest migration gives exactly the structure the table definitions describe, with no differences. Running the upgrade a second time does nothing. Start-up on an existing database keeps its data |
| `tests/test_openapi.py` | The committed `frontend/src/api/openapi.json` matches the running app's schema, so the generated types can't go stale |
| `tests/test_api.py` | Every route in spec §2.4 answers with the right status and shape. Unknown ids give 404. Validation errors come back as `{"detail": ...}` with field names. There is no reset route |
| `crm/tests/test_stages_meta.py` | Six stages in order with probabilities 10/25/50/75/100/0. `GET /api/meta` returns them with today and the time zone |
| `crm/organizations/tests/test_service.py` | Create, read, update and delete. The list counts contacts, open deals and open value correctly. Missing name is rejected |
| `crm/contacts/tests/test_service.py` | Create, read, update and delete, with and without an organization. Missing name or status is rejected, and so is a bad email |
| `crm/deals/tests/test_service.py` | **Create:**<br>• starts at its stage's probability,<br>• goes to the top of its column,<br>• gets today's close date if created at Won or Lost with no date. |
| | **Update (R-REC-2):** probability for a stage change alone, a hand-set probability alone, both together, and an unrelated edit, which keeps a hand-set probability. |
| | **Close date (R-REC-3):** set to today on a change to Won or Lost, unless the same request sets a date. Moving back to an open stage keeps the date (concern 4). |
| | **Stage-change entries (R-REC-5):** one per real change, none for an edit with no stage change, and `changed_at` is stored in UTC. |
| | **`is_late` (R-REC-4):** open and dated before today is late; dated today is not; Won and Lost are never late; no date is never late. |
| | **Validation:** negative values and probability outside 0–100 are rejected. |
| `crm/deals/tests/test_move.py` | **Moves (R-PIPE-3):**<br>• within a column, up and down,<br>• across columns to the top, middle and bottom,<br>• positions stay 0..n-1 with no gaps in both columns,<br>• an out-of-range index is clamped. |
| | **Side effects:** a move to Won or Lost sets probability and close date; a move within a column makes no stage-change entry; each move is all-or-nothing. |
| `crm/tests/test_deletes.py` | **Organization (R-DEL-1):** contacts and deals are kept, with no organization. |
| | **Contact (R-DEL-2):** deals are kept with no main contact, and the contact's activities are gone. |
| | **Deal (R-DEL-3):** activities and stage-change entries are gone. |
| | **Activity (R-DEL-4):** only that one is gone. |
| `crm/activities/tests/test_service.py` | Create on a contact and on a deal. Both, or neither, is rejected. Edit, mark done and not done. The record an activity is on can't be changed (concern 11) |
| `crm/tests/test_timeline.py` | **Contact timeline (R-PAGE-4, concern 6):**<br>• its own activities, plus activities on deals it's the main contact on,<br>• those follow a change of main contact,<br>• not stage changes. |
| | **Deal timeline:** activities and stage changes. |
| | **Order:** newest first, ties broken by entry time. |
| `crm/dashboard/tests/test_service.py` | Built on a small dataset made by hand, with known answers:<br>• open pipeline value and count,<br>• expected revenue,<br>• revenue and deals won, last 12 months,<br>• win rate, including no closed deals,<br>• monthly series with empty months as zero, and the 12-month window at a year boundary,<br>• funnel cumulative values with Lost left out (concern 5),<br>• follow-ups: overdue first, oldest first, then the next 7 days, done and later ones left out,<br>• follow-ups due count with overdue count,<br>• recent activity: 10 newest, mixed types, none in the future |
| `seed/tests/test_seed.py` | Volumes within range: about 40 organizations, 150 contacts, 120 deals and 400 activities. Every status and stage is present. |
| | Won and Lost fall in each of the last 12 months. About 8 late deals, 12 overdue and 10 upcoming follow-ups. |
| | Stage histories match each deal's path. Two runs on the same day give identical data, and a run on another day shifts the dates. |
| | Reseeding replaces everything. The seed applies migrations to a new file first. Emails use `example.com`. |

### 4.2 Frontend unit tests (Vitest and Testing Library, `frontend/src/**/*.test.ts(x)`)

The type check, `tsc --noEmit` against the generated API types, runs first. Code that doesn't match the API fails it.

| File | What it proves |
|---|---|
| `lib/money.test.ts` | `US$48,500`, `US$48.5K`, `US$1.2M` and `US$0`. Cents are rounded to whole dollars, and the currency is always shown |
| `lib/dates.test.ts` | Display formats. Days overdue. UTC timestamps are shown in local time. "Today" comes from `/meta`, not the browser's clock |
| `lib/late.test.ts` | `isLate` for all four cases in R-REC-4 |
| `lib/stageStyles.test.ts` | Every stage from `/meta` has a color, and the colors match spec §2.5 |
| `lib/followUps.test.ts` | Grouping into Overdue and Next 7 days, and the order within each group (R-DASH-5) |
| `components/DataTable.test.tsx` | Search is case-insensitive across the listed fields (R-TBL-2). Sorting toggles between ascending and descending. 25 rows per page, with the right "Showing x–y of n" |
| `features/contacts/ContactsPage.test.tsx` | Status chips filter, and work together with search (R-TBL-4) |
| `components/ConfirmDelete.test.tsx` | The consequence text for each record type, with counts (§1.3). Cancel is focused first |
| `features/deals/DealForm.test.tsx` | Required-field messages. Picking a stage fills in its probability, and picking Won or Lost fills in today's date. A hand-set probability survives until the stage changes. Only changed fields are sent |
| `features/pipeline/moveCard.test.ts` | Reorder within and across columns. Column totals and expected revenue after a move. Board totals cover open deals only (concern 10) |
| `features/pipeline/DealCard.test.tsx` | A late card has the tint, the Late pill and a Raspberry date. A non-late card, a Won card and a card without a date have none of them (R-PIPE-8). The card shows name, organization, short value, probability, date and initials |
| `features/pipeline/Board.test.tsx` | When a save fails, the card goes back and an error toast shows (R-PIPE-4) |
| `features/dashboard/FollowUps.test.tsx` | Overdue days are shown. Ticking the box calls "mark done" and removes the row. The empty state text |
| `components/Timeline.test.tsx` | Follow-up states: upcoming, due today, overdue and done. Stage-change entries have no Edit or Delete |

### 4.3 End-to-end tests (Playwright, Chromium, `e2e/`)

Each test starts from freshly seeded data, set up by the seed command, with the day fixed at 2026-11-27. Every test fails on any console error or warning, and on any request that doesn't go to localhost.

| File | Success criterion | What it does |
|---|---|---|
| `smoke.spec.ts` | 1 | Opens `/` and lands on the dashboard with figures. Visits every section and finds sample data on each |
| `tables.spec.ts` | 2 | **For organizations, contacts (lead, qualified, customer) and deals:**<br>• add, search, sort by a heading, edit and delete,<br>• reload after each change and check it's still there. |
| | | **Delete confirmations:**<br>• they show the right consequence text,<br>• the linked records end up kept or deleted as described in §1.3. |
| `records.spec.ts` | 3 | Filter contacts by each status. Open an organization, a contact and a deal, and check each shows the records it's linked to and links to them |
| `pipeline.spec.ts` | 4 | **Drag across columns:** the stage and probability change, and the deals list shows both. |
| | | **Drag within a column:** up and to the middle, then reload; the card stays where it was dropped. |
| | | **Totals:** the board and column totals change at once. |
| | | **Won:** dragging to Won sets the close date to 2026-11-27. |
| | | **Add deal:** adding in a column creates a deal at that stage, at the top. |
| | | **Late cards:** they show the tint and the Late label, and the tint goes after a move to Won. |
| | | **Keyboard:** one move is made with the keyboard. |
| `timeline.spec.ts` | 5 | Log a note on a contact and a call with a follow-up on a deal. Both appear newest first, the deal's call also shows on its main contact's timeline, and a stage change appears as an entry |
| `dashboard.spec.ts` | 5, 6 | **Follow-ups:** a new follow-up due tomorrow shows on the dashboard; marking it done there removes it. |
| | | **Figures:** they match the API. Winning a deal on the board changes Won, the win rate and the charts. |
| `offline.spec.ts` | R-RUN-5 | Loads every page and checks that no request left localhost, and that the three brand fonts loaded |
| `seed.spec.ts` | 2 (reset) | Change some data, run the seed command against the e2e database, reload, and check the sample data is back and dated relative to the fixed day |

### 4.4 By eye (success criterion 8)

Tests passing is necessary but isn't enough. Before the MVP is called done, someone uses it in Chrome the way a salesperson would. That covers every section and every action in the spec:
- adding, finding, editing and deleting each record,
- logging activities and follow-ups,
- dragging cards, including late ones,
- marking follow-ups done from the dashboard,
- resetting the data.

They compare each screen with `docs/mockups/final/` and the brand, with the console open. The date, what was checked, and anything that looked wrong go in `docs/STATUS.md`.
