# Spec: Accountable

This spec describes Accountable as it stands today: what it does, and how it's built. It's the source of truth for the product. A change starts from an intent in `docs/changes/<branch name>/`, and when the change is done, this spec is updated so it still describes the whole product.

The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## The product

### The problem it solves

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, with key figures, charts, a sales funnel, follow-ups due and recent activity.
- **Organizations**: the companies we do business with, each with its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.

### Who uses it

- One salesperson, on their own computer, every day. The rest of the sales team joins later.
- No other systems are involved.

### Constraints

- It runs locally, with one command that works on Mac, Linux and Windows. Node.js and uv are installed once, following the steps in `docs/STATUS.md`. After that, the command installs anything missing and starts everything.
- It needs the internet only to install dependencies. Using it needs none.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One command resets the data to fresh sample data.
- It opens in light mode, and has a dark mode one click away in the top bar. It's built for laptop and desktop screens.

## 1. Requirements

Each requirement has an ID, so tests and the status log can point to it.

### 1.1 Running it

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
  - It then installs Node and uv, and runs `npm run check`. The end-to-end tests use the Google Chrome already on GitHub's runner (`ACCOUNTABLE_E2E_CHROME`), not Playwright's Chromium.
  - If the run fails, it uploads Playwright's HTML report as the `playwright-report` artifact.
- **R-RUN-11** Two Claude Code subagents in `.claude/agents/` help check a change. Neither changes code, and both run on Sonnet:
  - **reviewer** (`reviewer.md`) reviews a branch, a commit or a range against `docs/REVIEW.md`, one pass at a time, and reports its findings by the policy's severities. It has Read, Grep, Glob and Bash. A hook in its file (`.claude/hooks/reviewer-read-only.mjs`) lets its Bash run only commands that read, such as `git diff`, `git log`, `git show`, `git grep`, `grep` and `find`, and refuses redirection to a file, command substitution and flags that write or run another program.
  - **ui-check** (`ui-check.md`) opens the running app with the Playwright MCP server (`.mcp.json`), screenshots each page in light and dark mode, and checks it against the brand skill (preloaded) and this spec. It saves the screenshots in `.playwright-mcp/`, which git ignores. It has Read, Grep, Glob and the Playwright tools that look and click, with no Bash, so it can't start the app. It opens dialogs but never saves, deletes or moves anything.

### 1.2 Records

| Record | Fields (required in bold) | Notes |
|---|---|---|
| Organization | **name**, website, industry, notes | Industry is free text, with suggestions from the values already used |
| Contact | **name**, **status** (lead, qualified, customer), email, phone, job title, organization | Email must look like an email if given. A lead is a contact with the lead status; there's no separate list of leads. With no organization, a contact is an individual |
| Deal | **name**, **stage**, **value** (US$, 0 or more), probability (0–100%), close date, organization, main contact | The main contact can be anyone; they don't have to belong to the deal's organization |
| Activity | **type** (note, call, email), **contact or deal** (exactly one), **description**, **date**, follow-up date, done | Done only matters when there's a follow-up date |

- **R-REC-1** Every record can be created, viewed, edited and deleted. Required fields are checked in the form and again by the backend. The form shows field-level errors in plain words, such as "Enter a name".
- **R-REC-2** Stage probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.
  - A new deal starts with its stage's probability.
  - When a deal changes stage, by drag or in the form, it takes the new stage's probability, unless the same edit sets a probability by hand.
  - A probability set by hand stays until the next change of stage.
  - The form sends only the fields that changed, so saving never resets a hand-set probability by accident.
- **R-REC-3** When a deal moves to Won or Lost, its close date becomes today. This happens whether the deal is dragged or changed in the form. In the form, the date fills in as soon as Won or Lost is picked, and the user can change it before saving. A deal created at Won or Lost with no close date gets today. A deal moved from Won or Lost back to an open stage keeps its close date, so it's late from the next day unless someone edits the date.
- **R-REC-4** A deal is **late** when its stage is not Won or Lost and its close date is earlier than today. A deal with no close date is never late.
- **R-REC-5** Every change of stage records an entry: "Moved from Proposal to Negotiation", with the date and time.
  - The app writes these entries itself. They appear on the deal's timeline and in the dashboard's recent activity.
  - They can't be edited or deleted on their own, and they're deleted with the deal.
  - Creating a deal doesn't add one.
- **R-REC-6** **Today** is the date on the computer's clock, in the computer's time zone. It's used for the close date on Won or Lost, late deals, overdue follow-ups and the sample data's dates. The backend works it out in one place and gives it to the frontend through `GET /api/meta`, so the two never disagree. The browser never reads its own clock for a business date.
- **R-REC-7** An activity stays on the record it was logged on. Editing an activity can change its type, description, date, follow-up date and done flag, but not its contact or deal. To move it, delete it and log it again.
- **R-REC-8** A contact's status changes only by hand. Winning a deal doesn't turn its main contact into a customer.

### 1.3 Deleting

Every delete opens a confirmation that names the record and says what will happen to the records linked to it, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."

- **R-DEL-1** Deleting an organization keeps its contacts and deals, and clears their organization.
- **R-DEL-2** Deleting a contact keeps the deals where it's the main contact and clears their main contact. It deletes the activities logged on the contact.
- **R-DEL-3** Deleting a deal deletes its activities and its stage-change entries.
- **R-DEL-4** Deleting an activity asks first and deletes only that activity.

### 1.4 Tables (Organizations, Contacts, Deals)

- **R-TBL-1** Each table has:
  - a search box,
  - sortable column headings (click once for ascending, again for descending),
  - an "Add" button,
  - Edit and Delete on each row,
  - 25 rows per page, with page controls and a count, such as "Showing 1–25 of 150". Search and sorting cover every row, not just the page on screen.
- **R-TBL-2** Search is case-insensitive and matches anywhere in the text. It checks these fields:
  - Organizations: name, industry and website.
  - Contacts: name, email, phone, job title and organization.
  - Deals: name, organization and main contact.
- **R-TBL-3** Clicking a record's name opens its page.
- **R-TBL-4** The Contacts table has status filter chips (All, Lead, Qualified, Customer), and they work together with search.
- **R-TBL-5** Each table has default columns and a default sort:

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, A–Z |
| Contacts | Name, Status, Organization, Job title, Email, Phone | Name, A–Z |
| Deals | Name, Stage, Value, Probability, Close date, Organization, Main contact | Close date, soonest first |

- **R-TBL-6** On the Deals table, a late deal's close date is shown in Raspberry with a "Late" label.
- **R-TBL-7** A table keeps its page after a save, a refetch or a dialog opening. Searching, sorting and changing the status filter go back to page 1. If rows are removed, the table moves to the last page that has any.

### 1.5 Record pages

- **R-PAGE-1** **Organization page**: the organization's details, its contacts and its deals, with Edit and Delete for the organization. From the page you can add a contact or a deal with this organization already filled in.
- **R-PAGE-2** **Contact page**: the contact's details, a link to their organization, the deals where they're the main contact, and a timeline. You can log an activity from the page.
- **R-PAGE-3** **Deal page**: the deal's details, with stage, value, probability, expected revenue (value times probability), close date and a Late label if it's late. It links to the organization and the main contact, and has a timeline. You can log an activity from the page.
- **R-PAGE-4** **Timelines** list entries newest first, by date. Entries on the same date are ordered by when they were entered.
  - A contact's timeline shows activities logged on the contact, plus activities logged on deals where the contact is the main contact at the time the timeline is viewed. Those carry the deal's name as a link. If a deal's main contact changes, its activities move to the new contact's timeline. If a deal has no main contact, its activities show only on the deal's timeline.
  - A deal's timeline shows its activities and its stage changes.
  - Each activity entry shows its type icon, description and date, plus its follow-up date and state if it has one: upcoming, due today, overdue or done.
  - Each activity has Edit, Delete and Mark done, or Mark not done.

### 1.6 Pipeline

- **R-PIPE-1** The board has six columns, in this order: New, Qualified, Proposal, Negotiation, Won and Lost.
  - Each column header shows the stage name, the number of deals and the total value.
  - The four open columns also show the stage's usual probability and their expected revenue.
  - Won and Lost show "Closed, 100%" and "Closed, 0%".
- **R-PIPE-2** Above the board, four figures cover all open deals: total value, expected revenue, the number of open deals and the number of late deals.
- **R-PIPE-3** Dragging a card to another column changes the deal's stage, which also changes its probability, its close date for Won or Lost, and adds a stage-change entry. Dragging within a column changes its place. The card stays exactly where it was dropped, also after a refresh.
- **R-PIPE-4** Totals update the moment a card is dropped. The board updates first and then saves. If saving fails, the card goes back to where it was and an error message explains why.
- **R-PIPE-5** Each column has an "Add deal" button under its header that opens the deal form with that stage already set. The new card goes to the top of the column.
- **R-PIPE-6** A card shows:
  - the deal name, organization and value,
  - its probability,
  - the close date,
  - the main contact's initials.

  Clicking a card opens the deal's page.
- **R-PIPE-7** Cards can also be moved with the keyboard (dnd-kit keyboard sensor): up and down within a column, left and right across columns. The screen reader announces each move.
- **R-PIPE-8** Late cards are color-coded, so they can be found at a glance:
  - the whole card is tinted Raspberry,
  - a Late label sits beside the date,
  - the date is shown in Raspberry.

  The tint comes off as soon as the deal stops being late: when it's moved to Won or Lost, or its close date is changed to today or later.

### 1.7 Dashboard

All figures come from one backend endpoint, so they always match the data. Months are calendar months, and "last 12 months" means the current month and the 11 months before it, counted by close date.

- **R-DASH-1** **Key figures**, shown beside the revenue chart:
  - **Won, last 12 months**, the lead figure: revenue won, and the number of deals won.
  - **Open pipeline**: total value of open deals, and how many there are.
  - **Expected revenue**: the sum of each open deal's value times its probability.
  - **Win rate, last 12 months**: deals won divided by deals won plus deals lost, by count.
  - **Follow-ups due**: follow-ups not yet done that are overdue or due in the next 7 days, and how many of them are overdue.
- **R-DASH-2** **Revenue won** line chart: revenue won per month for the last 12 months. The line ends with a dot on the current month.
- **R-DASH-3** **Deals won and lost** bar chart: the number of deals won and lost per month for the last 12 months, as two bars side by side.
- **R-DASH-4** **Sales funnel**: the value reaching each stage from New to Won. For each stage, it adds up the value of deals that are at that stage or have gone past it, counting open deals and deals won in the last 12 months. Lost deals are left out, because the stage they reached isn't reliably known. Each bar shows its value and its share of the New bar.
- **R-DASH-5** **Follow-ups**: follow-ups not yet done that are overdue or due in the next 7 days. Overdue ones come first, oldest first, then the rest in date order.
  - Each one shows the description, what it's for, and the due date.
  - What it's for is the deal or contact with its organization, each as a link: "Halvorsen Freight · Fleet telematics" for a deal, "Ana Ruiz · Brightwell Clinics" for a contact.
  - Overdue ones show the number of days in Raspberry. The rest show the due date as "Mon 30 Nov", or "Today".
  - A checkbox marks it done, and it then leaves the list.
  - If the list is empty, it says "No follow-ups due in the next 7 days".
- **R-DASH-6** **Recent activity**: the 10 latest entries, activities and stage changes together, with no entries dated after today. Each one shows a type icon, a short description, the record with its organization as links (as in R-DASH-5), and the date.
- **R-DASH-7** The dashboard reflects every change as soon as you go back to it, including a deal won on the board or a follow-up just logged.

### 1.8 Sample data

- **R-SEED-1** About 40 organizations across 6–8 industries, such as software, manufacturing, healthcare, retail, logistics, finance and hospitality.
- **R-SEED-2** About 150 contacts, at every status. Roughly 50% are leads, 20% qualified and 30% customers, and about 10 have no organization.
- **R-SEED-3** About 120 deals at every stage:
  - About 55 are open, spread across the four open stages.
  - About 40 are Won and 25 Lost, with close dates spread over the past 12 months, so every month has some.
  - Open deals have close dates in the next 1–4 months, except about 8 that are late.
  - Values run from US$2,000 to US$150,000.
  - A few deals have a probability set by hand.
- **R-SEED-4** About 400 activities:
  - Each deal has stage-change entries that match its path to its current stage.
  - About 12 follow-ups are overdue, about 10 fall due in the next 7 days, some are further out, and some are done.
  - Entries dated today fall before the current hour, so anything the user does after seeding shows above them in recent activity.
- **R-SEED-5** Every date is worked out from today, so the data always looks current. The seed uses a fixed random seed, so the same day always gives the same data, which keeps tests stable. Names, companies and emails are made up, and emails use `example.com` domains.

### 1.9 Quality

- **R-Q-1** There are no errors or warnings in the browser console during normal use.
- **R-Q-2** Every page loads in under 1 second on a laptop with the full sample data.
- **R-Q-3** Text meets WCAG AA contrast, in light mode and in dark mode. Every control is a real button, link or input, works with the keyboard and has a visible focus ring.
- **R-Q-4** Every request that fails shows a plain message, such as "Couldn't save the deal. Try again." No change is lost silently.

### 1.10 Light and dark mode

- **R-MODE-1** The app has a light mode and a dark mode. Light mode is the default.
- **R-MODE-2** A toggle in the top bar switches between them, so it's on every page, including "Page not found". The switch happens at once, with no reload, and keeps the page as it was: the same table page, search, open dialog and scroll position.
- **R-MODE-3** The choice is remembered in this browser (localStorage), so it survives a reload and a restart of the app. The saved mode is applied before the page is first drawn, so a dark page never flashes light. A different browser, or one with storage blocked, opens in light mode without any console error.
- **R-MODE-4** Everything follows the mode: every page and section, the top bar, tables, record pages, the board, charts and their tooltips, dialogs, comboboxes, tooltips, toasts, error messages, loading placeholders, and the browser's own controls such as date pickers, checkboxes and scrollbars.
- **R-MODE-5** Light mode looks exactly as it did before dark mode was added, apart from the toggle. The one exception is the secondary text on the Qualified and Proposal column headers (`--header-muted-warm`), which was darkened slightly because it failed R-Q-3 (§2.5).
- **R-MODE-6** The device's own dark mode setting is ignored. Only the toggle changes the mode.

## 2. Design

### 2.1 Architecture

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
- **Seed** (`backend/seed/`): run with `uv run python -m backend.seed`, through `npm run seed` (`scripts/seed.mjs`).
  - It takes the database file from `ACCOUNTABLE_DB`, so the end-to-end tests use the same command to reset their own databases.
  - The backend calls the same code when it creates a new database.
  - The app has no reset route, and nothing used only by tests ships inside it.
- **Check runner** (`scripts/check.mjs`): a plain Node script with no dependencies, behind `npm run check` and `npm run check:quick` (R-RUN-8). It runs every check even after one fails, prints a pass or fail summary, and exits non-zero if any failed. Its settings live in `eslint.config.mjs`, `.prettierrc.json` and `.prettierignore`, `.gitleaks.toml`, the `[tool.ruff]`, `[tool.coverage]` and `[tool.ty]` sections of `pyproject.toml`, and the `coverage` block in `frontend/vite.config.ts`.

### 2.2 Libraries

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

### 2.3 Data model

All tables have `id` (integer primary key), `created_at` and `updated_at`. Every connection turns on `PRAGMA foreign_keys = ON`, WAL mode and a busy timeout. The delete rules are also enforced inside a transaction in the service layer, so they don't depend on the pragma alone.

Each table is defined in its own module (`backend/crm/<module>/tables.py`) on one shared `MetaData`, which carries a naming convention for constraints so migrations get stable names. `backend/registry.py` imports every module's tables, so Alembic and the tests see the whole database. The first Alembic migration, `0001_initial.py`, creates everything below. Every later change to the structure is a new migration, reviewed by hand.

There are two kinds of time:
- **Timestamps** (`created_at`, `updated_at`, `changed_at`) are moments in time.
  - They are stored in UTC as ISO 8601 text with the offset, such as `2026-11-27T03:15:00+00:00`, through a column type that refuses a time with no zone.
  - The frontend shows them in the viewer's local time.
- **Calendar dates** (`close_date`, `occurred_on`, `follow_up_on`) are business days with no time and no zone, stored as `YYYY-MM-DD`. They're compared with "today" from the clock.

```
organizations   name TEXT NOT NULL, website TEXT, industry TEXT, notes TEXT

contacts        name TEXT NOT NULL, email TEXT, phone TEXT, job_title TEXT,
                status TEXT NOT NULL CHECK IN (lead, qualified, customer),
                organization_id → organizations ON DELETE SET NULL

deals           name TEXT NOT NULL,
                stage TEXT NOT NULL CHECK IN (new, qualified, proposal, negotiation, won, lost),
                value_cents INTEGER NOT NULL CHECK >= 0,
                probability INTEGER NOT NULL CHECK 0..100,
                close_date DATE,
                position INTEGER NOT NULL,          -- order within its stage column, 0 = top
                organization_id → organizations ON DELETE SET NULL,
                contact_id      → contacts      ON DELETE SET NULL

activities      type TEXT NOT NULL CHECK IN (note, call, email),
                contact_id → contacts ON DELETE CASCADE,
                deal_id    → deals    ON DELETE CASCADE,
                CHECK exactly one of contact_id, deal_id is set,
                description TEXT NOT NULL, occurred_on DATE NOT NULL,
                follow_up_on DATE, done BOOLEAN NOT NULL DEFAULT false

stage_changes   deal_id → deals ON DELETE CASCADE,
                from_stage TEXT NOT NULL, to_stage TEXT NOT NULL, changed_at DATETIME NOT NULL
```

- Money is stored as whole cents and sent to the frontend as cents. It's shown in whole dollars.
- Indexes are on every foreign key, on `deals(stage, position)` and on `activities(follow_up_on, done)`.

### 2.4 API

All routes are under `/api` and use JSON. Errors come back with a 4xx code as `{"detail": "..."}`. Validation errors add `"fields"`, which maps each field name to its message, such as `{"name": "Enter a name"}`, so the form can show each error next to its field.

| Method and path | Purpose |
|---|---|
| `GET /health` | `{"status": "ok"}`; the dev runner and the tests wait for it |
| `GET /organizations` | All organizations, with `contact_count`, `open_deal_count`, `open_value_cents` |
| `POST /organizations` | Create |
| `GET /organizations/{id}` | Details plus its contacts and deals |
| `PATCH /organizations/{id}` | Update the fields sent |
| `DELETE /organizations/{id}` | Delete, following R-DEL-1 |
| `GET /contacts` | All contacts, with organization name, `deal_count` and `activity_count` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` on `/contacts` | As above. The detail includes the organization and the contact's deals |
| `GET /contacts/{id}/timeline` | Timeline entries, following R-PAGE-4 |
| `GET /deals` | All deals, with organization and contact names, `is_late` and `activity_count` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` on `/deals` | As above. A stage change through PATCH follows R-REC-2, R-REC-3 and R-REC-5 |
| `POST /deals/{id}/move` | Body `{stage, index}`. Moves a card on the board. In one transaction it updates the stage, probability, close date and positions, and records the stage change. Returns the deals in the affected columns |
| `GET /deals/{id}/timeline` | Activities and stage changes |
| `POST /activities` | Create, with `contact_id` or `deal_id` |
| `PATCH /activities/{id}`, `DELETE /activities/{id}` | Update, mark done, delete |
| `GET /dashboard` | Key figures, the monthly series, the funnel, follow-ups and recent activity, in one response. Each follow-up and recent entry carries `organization_id` and `organization_name` for the deal's or contact's organization |
| `GET /meta` | Today's date and the time zone used, plus the stages in order, each with its label, default probability and whether it's open or closed. The frontend loads this once and uses it for late checks, default dates and the board's instant updates |

- The frontend fetches the full lists. TanStack Table then searches, sorts and paginates them in the browser, which is instant at this volume.
- **How a deal moves.** `index` is the card's place in the target column after the move. The service:
  1. takes the card out of its old column and closes the gap,
  2. puts it at `index` in the new column,
  3. renumbers that column from 0.

  Every move is made in one transaction. If the stage is the same, only positions change and no stage-change entry is made.

### 2.5 Look and feel

**Brand tokens** live in `frontend/src/styles/tokens.css` as CSS custom properties. It's the only file in `frontend/src` where a color is written down.

- `:root` holds the light values, and `:root[data-theme="dark"]` holds the dark ones. The mode is the `data-theme` attribute on `<html>` (R-MODE-3). Each mode also sets `color-scheme`, so the browser's own controls follow it.
- Every color, tint, shadow and overlay is a `var(--…)` token. That covers the CSS Modules, `global.css` and the colors set in TSX: charts, stage styles and toasts. No hex, `rgb()`, `rgba()`, `hsl()` or named color appears anywhere else in the app's source in `frontend/src`, and a test checks this (§3). Tests may name colors, to check the token values. Nothing is overridden for dark mode outside `tokens.css`.
- Dark mode follows the brand's dark surfaces: a `#04232E` page, black panels and cards, and Sea Mist ink.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, tables, dialogs, the top bar, chart tooltips, toasts |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Headings and body text |
| `--ink-muted` | `#4F6A73` | `#8DA3AA` | Secondary text, labels, chart axes |
| `--line` | `#E3EAEC` | `#1E3A44` | Row dividers, button outlines and chart grid lines |
| `--inverse` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | A solid fill that stands out on the page: the current section in the top bar, the Negotiation header and stage marks, selected filter chips and activity types, and CSS tooltips |
| `--on-inverse` | `#FFFFFF` | `#073B4C` Midnight | Text on `--inverse` |
| `--on-inverse-muted` | `#CDD8DB` Sea Mist | `#3D5F69` | Secondary text on `--inverse` |
| `--on-accent` | `#073B4C` Midnight | `#073B4C` Midnight | Text on Sea Green, Marigold and Coral fills, such as primary buttons and the deal-count chip |
| `--on-deep` | `#FFFFFF` | `#FFFFFF` | Text on the deep shades |
| `--primary` | `#06D6A0` Sea Green | same | Primary buttons, Won, positive figures, the revenue line, won bars |
| `--primary-text` | `#037A5B` | `#06D6A0` | Sea Green as text |
| `--primary-tint` | Sea Green at 16% | same | Stage-change entries in recent activity |
| `--secondary` | `#FFC145` Marigold | same | Qualified stage, second chart series |
| `--secondary-text` | `#8A5C00` | `#FFC145` | Marigold as text |
| `--tertiary` | `#F78C6B` Coral | same | Proposal stage, third series |
| `--tertiary-text` | `#B4441F` | `#F78C6B` | Coral as text |
| `--info` | `#118AB2` Cerulean | same | New stage, information, large text, chart marks and icons |
| `--info-text` | `#0B6683` | `#5CC3E6` | Cerulean as text, on the Lead pill |
| `--info-deep` | `#0E7799` | same | Behind small white text |
| `--link` | `#0E7799` | `#4CB8DD` | Links |
| `--alert` | `#EF476F` Raspberry | same | Late, overdue, delete: large marks and icons |
| `--alert-deep` | `#D12A55` | same | Behind small white text: Late and Overdue pills, the Delete button, error toasts |
| `--alert-text` | `#C21F4B` | `#F26A8B` | Raspberry as text |
| `--alert-tint` | `#FDE9EE` | `#300E16` | Background of a late card and of the Late count above the board |
| `--neutral` | `#8AA1A8` Slate | same | Lost stage, lost bars |

Supporting tokens, for states and depth:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--hover` | `#F6F9F9` | `#0B1E24` | Button hover |
| `--row-hover` | `#F8FAFB` | `#081A20` | Table row hover |
| `--primary-hover` | `#05C492` | same | Primary button hover |
| `--alert-hover` | `#BD244B` | same | Delete button hover |
| `--input-line` | `#CFDADD` | `#3A5660` | Input and combobox outlines |
| `--faint` | Midnight at 4% | Sea Mist at 6% | "+ Add deal" buttons, the bar chart's hover band |
| `--faint-strong` | Midnight at 8% | Sea Mist at 12% | "+ Add deal" on hover |
| `--today-tint` | Marigold at 30% | same | The "Today" follow-up pill |
| `--status-lead`, `--status-qualified`, `--status-customer` | Cerulean at 14%, Marigold at 24%, Sea Green at 18% | same | Status pill backgrounds |
| `--header-new`, `--header-qualified`, `--header-proposal`, `--header-won`, `--header-lost` | 22% tint of the stage color, Lost 28% | 30% tint, Lost 36% | Board column headers |
| `--header-muted` | `#3D5F69` | `#B8C8CC` | Secondary text on the New, Won and Lost headers |
| `--header-muted-warm` | `#4D6871` | `#B8C8CC` | Secondary text on the Qualified and Proposal headers |
| `--count` | White at 70% | Black at 35% | The count pill on a tinted header |
| `--count-inverse` | White at 16% | Midnight at 12% | The count pill on the Negotiation header |
| `--skeleton` | `#E6ECEE` | `#12303A` | Loading placeholder shapes |
| `--overlay` | Midnight at 35% | Black at 60% | Behind dialogs |
| `--drop-line` | Midnight at 30% | Sea Mist at 35% | The dashed outline where a dragged card will land |
| `--focus` | A Cerulean ring at 45% | A `#4CB8DD` ring at 60% | Focus rings |
| `--chart-cursor` | `#CCCCCC`, Recharts' own default | `#3A5660` | The outline of a chart's hover band and line |
| `--toast-ink`, `--toast-line` | `#171717` and `#EDEDED`, Sonner's own light toast text and border | `#CDD8DB` and `#1E3A44`, as `--ink` and `--line` | Toast text and border |
| `--shadow`, `--shadow-card`, `--shadow-late`, `--shadow-raised` | Today's soft Midnight and Raspberry shadows | Black shadows at about twice the strength | Panels; cards; late cards; a dragged card |
| `--shadow-pop`, `--shadow-menu`, `--shadow-tooltip` | Today's soft Midnight shadows, one per kind, as before | Black shadows at about twice the strength, with a 1px `--line` hairline, because black on a black panel has no edge | Dialogs; picker menus; chart tooltips |

- Small white text on full-strength Cerulean (3.96:1) or Raspberry (3.62:1) is too faint, so buttons and pills with white text use the deep shades. The full-strength colors are kept for large text, chart marks and icons. White on the deep shades is at least 5.0:1.
- As the brand asks, Sea Green, Marigold and Coral are darkened for text in light mode. In dark mode they're used at full strength, which is already bright enough on black.
- Text on Sea Green, Marigold and Coral fills stays Midnight in dark mode (`--on-accent`), because Sea Mist on Sea Green is only 1.3:1.
- **Light mode:** the "text" shades reach at least 4.5:1 contrast on white. Each was checked. On the late tint, Raspberry text measures 5.0:1, Midnight 10.4:1 and muted text 5.0:1. On the Proposal header, `--header-muted-warm` measures 4.55:1; it was `#4F6A73` (4.42:1) before dark mode, and was darkened slightly to pass.
- **Dark mode:** every text color reaches at least 4.5:1 on the black panels and on the `#04232E` page. Each was checked:
  - Sea Mist is 14.4:1 on panels and 11.2:1 on the page. Muted text is 8.0:1 and 6.2:1.
  - Sea Green text is 11.1:1 on panels, Marigold 13.0:1, Coral 8.9:1 and Raspberry text 7.2:1 (5.6:1 on the page). Links are 9.2:1 and 7.2:1.
  - On the late tint, Raspberry text measures 6.0:1, Sea Mist 12.0:1 and muted text 6.6:1.
  - On the column-header tints, Sea Mist is at least 5.6:1 and the header muted shade at least 4.7:1.
  - On Sea Mist, Midnight is 8.3:1 and `#3D5F69` is 4.75:1.
- Raspberry is used only for late deals, overdue follow-ups and deleting.

**Status pills** (`lib/stageStyles.ts`): Lead is `--info-text` on `--status-lead` (5.48:1 in light mode, 9.4:1 in dark), Qualified is Marigold text on a Marigold tint, and Customer is Sea Green text on a Sea Green tint. The tints are the same in both modes, and the text uses each color's "text" token, so it lightens in dark mode.

**Type:**
- Instrument Sans is used for all headings and body text. The body is 14px and page titles are 28px semibold.
- Instrument Serif is used only for the tagline under the wordmark, "Your customers and sales, in one place", and for empty-state lines.
- JetBrains Mono, with tabular figures, is used for:
  - money,
  - percentages,
  - dates in tables,
  - counts in key figures.

**Shapes:**
- Panels and cards have rounded corners, 14px for panels and 10px for cards, and no outline. A very soft shadow lifts them off the page.
- No panel has a border on one edge, and there is no rule line across the top of the page.
- Gradients are used once at most, as a faint fill under the revenue line.

**Writing and money:**
- Labels are short and plain, such as "Add deal", "Log activity" and "Mark done". There are no exclamation marks.
- Money always shows its currency: `US$48,500`. Large figures in tiles and column headers are shortened, such as `US$1.2M` and `US$48.5K`.

**Stage colors:**

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| Cerulean | Marigold | Coral | Midnight (Sea Mist in dark mode) | Sea Green | Slate `#8AA1A8` |

- The brand has five accent colors and Raspberry is kept for alerts, so Lost uses a neutral slate.
- Negotiation's color is `--inverse`: Midnight in light mode and Sea Mist in dark mode, where Midnight would barely show on black. This applies to its dot, its funnel band and its column header.
- Outside the board, stages show as a colored dot or pill.
- On the board, each column header is a rounded panel filled with its stage color, never a colored top edge:
  - New, Qualified, Proposal and Won use a tint of the stage color, with `--ink` text. The tint is 22% in light mode and 30% in dark mode, so the header still stands out on the dark page.
  - Lost uses a tint of slate, 28% in light mode and 36% in dark mode.
  - Negotiation is solid `--inverse`, because a tint of Midnight would read as gray. In light mode it's Midnight with white and Sea Mist text. In dark mode it's Sea Mist with Midnight and `#3D5F69` text.
- `lib/stageStyles.ts` names only tokens, such as `var(--info)` and `var(--header-new)`, so every stage looks right in both modes and no code has to know which mode is on.

**Alerts:**
- Late deals and overdue follow-ups use a Raspberry "Late" or "Overdue" pill with white text, and the date in Raspberry text.
- On the board, a late card is also tinted `--alert-tint` across the whole card (R-PIPE-8): pale pink in light mode, deep Raspberry in dark mode.
- Cards are never marked with a colored side border.

### 2.6 Layout and screens

The app is built for laptop and desktop screens from 1280px wide. Below that, it holds its layout and the page scrolls sideways.

The design is in `docs/mockups/final/`, with a screenshot beside each page. It takes the "Focus" mockup's top bar and dashboard and the "Command" mockup's board, and adds the late-card tint. The other three mockups are kept for reference. The mockups are in light mode. Dark mode has no mockup of its own: it's the same layout with the dark token values.

```
┌────────────────────────── top bar, floating ────────────────────────────┐
│ Accountable  tagline   (● Dashboard) Organizations Contacts Deals       │
│                        Pipeline                     (☾)  [+ Add deal]   │
└─────────────────────────────────────────────────────────────────────────┘
  Page title
  ┌────────────────────────── panel ───────────────────────────────────┐
  │                           page content                             │
  └────────────────────────────────────────────────────────────────────┘
                                --page
```

- **Top bar**:
  - A rounded panel that floats 16px from the top and sides of the window: white in light mode, black in dark mode.
  - It holds the wordmark with the tagline beside it in Instrument Serif, then the five sections in order (Dashboard, Organizations, Contacts, Deals, Pipeline), each with a Lucide icon.
  - The current section is an `--inverse` pill: Midnight with white text in light mode, Sea Mist with Midnight text in dark mode.
  - "Add deal", a Sea Green button, sits at the right.
  - Just left of "Add deal", a round icon button switches the mode (R-MODE-2). It shows a Lucide Moon in light mode and a Sun in dark mode. Its aria-label and its CSS tooltip say "Switch to dark mode" or "Switch to light mode". The tooltip shows below the button, since there's no room above the top bar.
  - The top bar has no search box. Search lives in each table (R-TBL-2).
- **Routes**:
  - `/` Dashboard
  - `/organizations`, `/organizations/:id`
  - `/contacts`, `/contacts/:id`
  - `/deals`, `/deals/:id`
  - `/pipeline`
  - Any unknown route shows a short "Page not found" with a link home.

**Dashboard:**
```
┌ one wide panel ─────────────────────────────────────────────────────┐
│ Won, last 12 months   │ Revenue won by month (line, 12 months)      │
│ US$978K  ✓ 43 deals   │                                              │
│ ───────────────────── │                                              │
│ Open pipeline  Expected revenue                                      │
│ Win rate       Follow-ups due                                        │
└─────────────────────────────────────────────────────────────────────┘
┌ Sales funnel ────────────────────┐┌ Deals won and lost (bars) ──────┐
│   ▀▀▀▀▀▀▀▀▀▀  New      US$2.88M  ││                                  │
│    ▀▀▀▀▀▀▀▀   Qualified          ││                                  │
│      ▀▀▀▀     … Won              ││                                  │
└──────────────────────────────────┘└──────────────────────────────────┘
┌ Follow-ups ──────────────────────┐┌ Recent activity ─────────────────┐
│ OVERDUE (3)                      ││ ⇄ Moved from Proposal to …       │
│ ○ Send revised proposal  6 days  ││ │                                │
│ NEXT 7 DAYS (4)                  ││ ☎ Discussed rollout timeline …  │
└──────────────────────────────────┘└──────────────────────────────────┘
```
- **Key figures**: these share one panel with the revenue chart. "Won, last 12 months" is the lead figure, shown at 44px with a Sea Green chip for the deal count. The other four sit in a 2×2 grid below a divider. All figures are in large mono numbers.
- **Follow-ups** are grouped under "Overdue" and "Next 7 days" headings, each with a count; the Overdue count is a Raspberry pill. Each row has a round checkbox to mark it done, and shows "6 days overdue" in Raspberry or the due date in muted text.
- **Recent activity** is a timeline: a round icon for each entry, joined by a thin line, with stage changes in a Sea Green tint.
- **Charts**:
  - The revenue line is Sea Green on a faint Sea Green fill, ending in a dot on the current month. Won bars are Sea Green and lost bars are slate.
  - The funnel is a stepped funnel shape. Each band is in its stage color, and the value and "% of New" are shown on the right.
  - Tooltips show exact US$ values.
  - Axes show short month names such as "Dec 25", and money axes are shortened.
  - Every chart has a title and an accessible text summary.
  - Charts take every color from the tokens, passed to Recharts as `var(--…)`, so they switch with the mode without being redrawn. Text and axes use `--ink` and `--ink-muted`, grid lines `--line`, and the dots on the revenue line are outlined in `--panel`. Tooltips sit on `--panel` with `--ink` text and `--shadow-tooltip`. The hover band is `--faint`, outlined in `--chart-cursor`.

**Tables:**
- A single panel holds the toolbar, the table and the pagination.
  - The toolbar has the search box on the left, the filter chips (on Contacts), and "Add" as a Sea Green button on the right.
- The table header is sticky, and the sort arrows sit next to the heading text.
- Rows are 48px high. Edit and Delete are icon buttons with CSS tooltips at the end of the row, always visible.
- Empty search results say "No contacts match 'xyz'", with a button to clear the search.

**Record pages:**
- At the top: a breadcrumb such as "Contacts / Ana Ruiz", the name, a status or stage pill, and Edit and Delete buttons.
- Two columns below that:
  - On the left, a details panel, followed by the linked records (contacts or deals) as compact lists.
  - On the right, the timeline, with "Log activity" at the top.
- **Log activity** form, inline in the timeline panel:
  - a type toggle (Note, Call, Email),
  - a description,
  - the date, defaulting to today,
  - an optional follow-up date.

**Pipeline:**
```
Pipeline                     [Open value US$1.9M] [Expected US$782K] [Open deals 55] [Late 8]
┌ New      16 ┐┌ Qualified 15 ┐┌ Proposal 13 ┐┌▓Negotiation 11▓┐┌ Won   43 ┐┌ Lost  25 ┐
│ US$412K     ││ US$486K      ││ US$538K     ││▓US$467K       ▓││ US$978K  ││ US$512K  │
│ 10% · exp.  ││ 25% · exp.   ││ 50% · exp.  ││▓75% · exp.    ▓││ Closed   ││ Closed   │
└─────────────┘└──────────────┘└─────────────┘└────────────────┘└──────────┘└──────────┘
[ + Add deal  ][ + Add deal   ][ + Add deal  ][ + Add deal     ][+ Add deal][+ Add deal]

A normal card:                         A late card (░ = Raspberry tint):
┌──────────────────────────────────┐   ┌░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░┐
│ Guest wifi upgrade   US$18.5K 10% │   ░ Line monitoring      US$88K 25%  ░
│ Pinecrest Hotels      12 Feb (SM) │   ░ Ironvale…  [Late] 22 Nov  (RD)   ░
└──────────────────────────────────┘   └░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░┘
```
- To the right of the page title, three chips in the panel color show the open value, open expected revenue and number of open deals. A fourth chip shows the number of late deals, tinted Raspberry with Raspberry text.
- **Columns**:
  - The board uses the full window width. The four open columns share it equally, each at least 220px wide. Won and Lost are a little narrower, at least 200px.
  - The board fills the window's height. Each column scrolls on its own below its header, and the board scrolls sideways if the window is too narrow.
- **Column header**: a tinted panel (see Stage colors) showing:
  - the stage name with the count in a small pill,
  - the total value at 20px in mono,
  - "10% · expected US$41K" for open stages, or "Closed, 100%" and "Closed, 0%" for Won and Lost.
- **Add deal**: a full-width "+ Add deal" button under each header, on `--faint`: a faint Midnight tint, or a faint Sea Mist tint in dark mode.
- **Cards** are compact cards in the panel color, 10px rounded, on the page background:
  - The first line has the deal name on the left, and the value (shortened, such as `US$88K`) and probability on the right.
  - The second line has the organization, cut short with an ellipsis if needed, then the close date and the main contact's initials in a small circle.
  - A late card is tinted Raspberry across the whole card, with a Late pill before the date and the date in Raspberry (R-PIPE-8).
  - While a card is being dragged, it tilts slightly and is raised with a shadow. A dashed placeholder shows where it will land.

**Forms:**
- Forms open in a Radix dialog that is 480px wide, with the label above each field. Dialogs sit on `--panel` over `--overlay`, and comboboxes and date fields follow the mode.
- Organization and contact pickers are searchable comboboxes.
- Pressing Enter saves and Esc cancels.
- The save button reads "Save deal", "Save contact" and so on.

**Delete confirmation:**
- A Radix alert dialog shows the consequence text from 1.3.
- The confirm button is Raspberry and says "Delete", and Cancel is focused first.

**Feedback:**
- A toast shows after each save or delete, such as "Deal saved" or "Contact deleted".
- Errors show in a Raspberry toast with the reason.
- Toasts use `--panel`, `--toast-ink` and `--toast-line`, which keep Sonner's own colors in light mode, and error toasts use `--alert-deep` with white text, so they follow the mode. Sonner's own `theme` follows it too.
- While data loads, placeholder shapes in `--skeleton` take the place of the content. Spinners are not used.

### 2.7 Frontend structure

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

How the mode works (R-MODE-1–6):
- The inline script in `index.html` reads localStorage before the stylesheet and the app load. If the saved value is `dark`, it sets `data-theme="dark"` on `<html>`. Otherwise it leaves light mode alone.
- `lib/theme.ts` reads and saves the mode, and sets or clears the attribute. The toggle in the top bar (`ThemeToggle`) uses it.
- Both use the storage key `accountable.mode`, with the value `light` or `dark`. Every read and write is wrapped, so blocked storage means light mode, with no error.
- Switching only changes the attribute. The tokens do the rest, so no page or chart is re-rendered and nothing else is lost.

The backend owns the stages, their order and their probabilities. The frontend gets them from two places:
- the generated types, where the stage is a union type,
- `GET /meta`, for the probabilities and today's date.

It keeps only how each stage looks, in `lib/stageStyles.ts`. That file is typed as `Record<Stage, …>`, so a stage added on the backend fails the type check until it has a color.

### 2.8 Backend structure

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

## 3. Verification

| Area | Tests |
|---|---|
| Backend (pytest) | Each delete rule (R-DEL-1–3). Default and hand-set probability (R-REC-2). Close date on Won/Lost through move and through PATCH (R-REC-3). Late (R-REC-4). Stage-change entries (R-REC-5). Move and positions, within a column and across columns. Contact timeline including activities on deals. Each dashboard figure against data built by hand. Seed volumes and relative dates. Validation of required fields. Only local Host headers are answered (R-RUN-7). Migrations build the same structure as the table definitions. The committed OpenAPI schema matches the app. Timestamps are stored in UTC |
| Frontend (Vitest and type check) | Every page, form and shared component, as a user sees it: tables (search, sort, paging, add, edit, delete), record pages, forms and their validation, the delete confirmation, timelines and logging activities, the board by mouse and keyboard, the dashboard's figures and charts, the top bar and routes. Also the API hooks and what each save fetches again, loading `/api/meta`, money and date formatting, `isLate`, stage styles cover every stage, `moveCard`. The mode toggle: it switches the mode, saves it, changes its icon and label, and falls back to light mode when storage is blocked. No hex, `rgb()`, `rgba()`, `hsl()` or named color appears in the app's source in `frontend/src` outside `tokens.css`, leaving out tests. Every `var(--…)` used is defined in `tokens.css`, and the dark block only redefines tokens that light mode defines. The text and background pairs in §2.5 reach their contrast ratios in both modes, worked out from `tokens.css` itself. `tsc --noEmit` passes against the generated API types. Coverage is at least 80% on every measure |
| End to end (Playwright, Chromium) | • start the app and land on the dashboard with data (`smoke`)<br>• create, search, sort, edit and delete on each table, then reload (`tables`, `records`)<br>• filter contacts by status<br>• drag a card across columns and within a column, by mouse and by keyboard, then reload; check the totals, the Won close date and the deals list (`pipeline`)<br>• log an activity and a follow-up, then mark it done from the dashboard (`timeline`)<br>• check the dashboard figures change after a deal is won (`dashboard`)<br>• nothing is fetched from the internet (`offline`)<br>• the seed command resets the data (`seed`)<br>• the app opens in light mode; the toggle is in the top bar on every section and switches to dark mode; dark mode is still on after a reload, and switching back to light is remembered after a reload too; a saved dark mode applies with the app's code emptied, so the page never flashes light; switching keeps the table's search, page and rows; dialogs, toasts and chart grid lines follow the mode; with storage blocked, the app opens in light mode and the toggle still works (`theme`)<br>Every test fails on any console error or warning, and on any request that leaves the computer |
| By eye | Someone uses every section and action in a real browser, the way a salesperson would, in light mode and in dark mode. They check each screen against this spec and the brand, check that light mode looks as it did before dark mode was added, and confirm there are no console errors. The result is recorded in `docs/STATUS.md` |

How the end-to-end tests run:
- Global setup runs `uv sync`, installs Playwright's Chromium if it's missing (unless `ACCOUNTABLE_E2E_CHROME` is set), and builds the frontend once.
- The tests run in parallel. Each worker starts its own backend (port 8101+n, database `data/e2e-n.db`) and its own `vite preview` of the production build (port 5201+n), so they can run while the app is open. See `e2e/servers.ts`.
- Before each test, the worker's data is reset with the seed command.
- The day is fixed at 27 Nov 2026 (`ACCOUNTABLE_TODAY`), in UTC. The browser's clock isn't fixed, because the app never reads it.
- `ACCOUNTABLE_E2E_WORKERS` sets the number of workers.
- `ACCOUNTABLE_E2E_CHROME=1` makes `npm run test:e2e` drive the installed Google Chrome, with Chromium's waits and workers, and skips installing Chromium. CI sets it.
- When `CI` is set, Playwright also writes an HTML report to `playwright-report/`.

## 4. Not in the product yet

- sign-in, accounts or several users sharing the same data, and a record of who did what,
- access from beyond the computer it runs on,
- following the device's own dark mode setting,
- remembering the mode across browsers,
- phone layouts,
- AI features,
- email, calendar or phone integrations,
- currencies other than US dollars,
- reports beyond the dashboard,
- tags and custom fields,
- changing the pipeline stages,
- import and export.
