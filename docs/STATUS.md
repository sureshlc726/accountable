The MVP is built. Each change since has its own `docs/changes/<branch name>/` folder. See Progress below.

## How to run Accountable

### Install three things, once

1. **Node.js 24 or later** (the current LTS is best): download it from https://nodejs.org and run the installer. On a Mac with Homebrew, `brew install node` also works.
2. **uv**, which runs the Python backend:
   - Mac or Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
   - Windows (PowerShell): `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`

   Open a new terminal afterwards so it's on your path.
3. **gitleaks**, which `npm run check` uses to look for secrets (not needed just to run the app):
   - Mac: `brew install gitleaks`
   - Linux or Windows: download a release from https://github.com/gitleaks/gitleaks/releases and put it on your path.

You don't need to install Python. uv downloads Python 3.12 the first time.

### Set up Supabase and `.env`, once

Accountable signs people in with Supabase Auth, and the built app keeps its data in Supabase's Postgres. `npm run dev` needs the first two settings below; `npm start` and Render need all three. The tests need none of them.

1. Create a project at https://supabase.com (the free plan is enough).
2. **Turn on asymmetric signing keys.** In the dashboard, open Project Settings, JWT Keys, and start using a new ECC (P-256) or RSA signing key. Older projects sign tokens with a shared secret (HS256), which the backend refuses, so every request would answer "Sign in to continue".
3. **Copy the settings into `.env`.** Copy `.env.example` to `.env` at the repo root and fill in:
   - `SUPABASE_URL`: the project URL, such as `https://abcd1234.supabase.co` (Project Settings, Data API).
   - `SUPABASE_PUBLISHABLE_KEY`: the publishable key, starting `sb_publishable_` (Project Settings, API Keys). It's public by design, since the browser uses it, but it stays in `.env` anyway.
   - `DATABASE_URL`: the **session pooler** connection string (Connect, Session pooler), with your database password in it. Render can't reach the direct connection, and the transaction pooler breaks psycopg's prepared statements.

   `.env` is ignored by git. A command that needs a setting that's missing stops and names it.
4. **Add the people.** There's no sign-up page. In Authentication, Users, choose Add user, Create new user, with their email and a password, and tick Auto Confirm User. Then give them a display name, which is what Accountable shows: in the SQL Editor, run

   ```sql
   update auth.users
   set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"display_name": "Ana Ruiz"}'
   where email = 'ana@example.com';
   ```

   Someone with no display name is shown by their email. A new display name shows on records they save from then on; records saved before keep the old one.

The first time the built app starts against the empty Supabase database, it creates the tables and loads the sample data. It never loads sample data again, even if every record is deleted. `npm run seed` refuses to touch Postgres.

### The commands

Run them from the repo's folder:

| Command | What it does |
|---|---|
| `npm run dev` | Starts Accountable and opens it in your browser at http://localhost:5173, on the sign-in screen. It keeps its data in the local SQLite file and signs in against Supabase, so it needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env` and an internet connection; it never uses `DATABASE_URL`. The first run installs everything it needs, which takes a few minutes. Ctrl+C stops it |
| `npm run dev:local-auth` | The same, but signs in against a stand-in for Supabase Auth on this computer (port 5300), so it needs no settings and no internet. It prints its made-up people when it starts: `ana@example.com` (password `stand-in-ana`), `ben@example.com` (`stand-in-ben`) and `casey@example.com` (`stand-in-casey`, no display name) |
| `npm start` | Runs the built app the way Render does: builds the frontend, then one server at http://localhost:8000 serving the frontend and the API, against Supabase's Postgres at `DATABASE_URL`, signed in against Supabase. Needs all three settings |
| `npm run seed` | Replaces all data in the local SQLite file with fresh sample data, dated from today. It works while the app is running: refresh the browser afterwards. It refuses a Postgres database |
| `npm test` | Runs every test: backend (pytest), frontend (type check and Vitest), then end-to-end (Playwright's own Chromium, several at once). About 30 seconds. It fails if any test fails, and never touches your data. The first run downloads Chromium, which needs the internet once |
| `npm run test:e2e:chrome` | The end-to-end tests in the installed Google Chrome instead. On a laptop where company policy adds extensions to Chrome, it takes several minutes |
| `npm run check` | Every quality check, then every test: the registry check, Prettier, ESLint, ruff, ty, gitleaks, then `npm test` with unit test coverage of at least 80%. It runs them all, prints a summary, and fails if any failed |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting (Prettier and ruff format) |

- **Ports:** the backend runs on port 8000 and the frontend on 5173. The end-to-end tests use ports from 8101 and from 5201, one pair per worker, and the stand-in sign-in on 5300, so they can run while `npm run dev` is open (but not while `npm run dev:local-auth` is, since both use 5300).
- **Your data** under `npm run dev` lives in `data/accountable.db`. Delete that file to start again with fresh sample data. The team's data lives in Supabase.

### Deploy to Render, once

1. Push the repo to GitHub.
2. In Render's dashboard, choose New, Blueprint, and pick the repo. Render reads `render.yaml`: one free web service that installs the packages, builds the frontend, runs Uvicorn, and checks `/api/health`.
3. Render asks for `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (they're `sync: false` in the file, so they're never written in it). Paste the same values as in `.env`.
4. Set `ACCOUNTABLE_TZ` in `render.yaml` to the team's time zone, such as `Australia/Sydney`; it's `America/New_York` for now. It decides "today" for everyone.

Every push to `main` deploys. The app answers at its onrender.com address. On the free plan it sleeps after 15 minutes with no visits, and the first visit after that waits while it wakes.

### For developers

- **Git hooks:** `npm install` sets up lefthook's pre-commit hook (the `prepare` script, `scripts/install-git-hooks.mjs`). It formats the staged files and puts them back in the commit, then runs ESLint, ruff check, tsc, ty and gitleaks. It takes about 1 to 10 seconds, depending on what's staged. To set it up by hand, run `npx lefthook install`. Outside a git repository, such as a deploy build, the install skips the hooks instead of failing.
- **Claude Code hooks** (`.claude/settings.json`):
  - `npm run check:quick` runs when Claude Code finishes a turn, which takes about 40 seconds, and any failure is sent back to it once.
  - Claude Code can't edit `.env`, or run a shell command whose text names it.
  - Review or switch the hooks off with `/hooks`.
- **Claude Code subagents** (`.claude/agents/`, both on Sonnet, neither changes code). Claude Code loads new subagents when it starts, so restart it after adding one.
  - **reviewer** reviews a branch, commit or range against `docs/REVIEW.md`. Its Bash runs only commands that read (`.claude/hooks/reviewer-read-only.mjs`). Hooks in an agent's file only run once the folder is trusted.
  - **ui-check** checks the running app (`npm run dev:local-auth` first) with the Playwright MCP server, in light and dark mode, signed in as a stand-in person. Its screenshots go in `.playwright-mcp/`, which git ignores.
- **API types:** after changing any backend route or schema, run `npm run gen:api` to regenerate `frontend/src/api/openapi.json` and `schema.d.ts`, and commit both. `npm test` fails if they're out of date.
- **Database migrations:** after changing a table in `backend/crm/<module>/tables.py`:
  1. Run `uv run alembic revision --autogenerate -m "what changed"`.
  2. Read the new file in `backend/migrations/versions/` and fix it by hand.
  3. Run `uv run pytest backend/tests/test_migrations.py`.

  The app applies new migrations by itself the next time it starts.
- **Opening the browser:** set `ACCOUNTABLE_NO_OPEN=1` to stop `npm run dev` from opening a browser tab.
- **How the end-to-end tests run:**
  - Global setup runs `uv sync`, builds the frontend once, and starts the stand-in for Supabase Auth on port 5300. It never reads `.env`.
  - The tests then run in parallel. Each Playwright worker starts its own backend (port 8101+n, database `data/e2e-n.db`, `SUPABASE_URL` pointing at the stand-in) and its own `vite preview` of the build (port 5201+n). See `e2e/servers.ts`.
  - Each worker signs in once per stand-in person through the sign-in screen and reuses the saved browser state. Tests start signed in as Ana Ruiz; `test.use({ signedOut: true })` or `test.use({ asPerson: PEOPLE.casey })` changes that, and `openAs(PEOPLE.ben)` opens a second browser as someone else. See `e2e/fixtures.ts`.
  - Before each test, the worker's data is reset with the seed command.
  - The day is fixed at 27 Nov 2026 (`ACCOUNTABLE_TODAY`), in UTC.
  - A test fails on any console error or warning, and on any request that leaves the computer.
- **npm registry:** the repo's `.npmrc` sets `registry=https://registry.npmjs.org/`, which wins over a laptop's own npm settings for installs in this repo, so a company mirror's address never lands in `package-lock.json`. The `registry` check in `npm run check` and `check:quick` (so CI too) fails, naming each package, if any `resolved` URL in `package-lock.json` isn't on `https://registry.npmjs.org/`, or any package in `uv.lock` isn't from `https://pypi.org/simple`. If your network blocks the public registry, ask before falling back to a mirror.
- **Workers:** half the CPU cores, at most one per 3 GB of memory. The cap is 8 for Chromium and 3 for `test:e2e:chrome`. `ACCOUNTABLE_E2E_WORKERS` overrides it.
- **CI** (`.github/workflows/ci.yml`): GitHub Actions runs on every push to any branch. One job, `check`, installs gitleaks and scans for secrets first, then installs Node and uv and runs `npm run check:quick`. CI doesn't run the end-to-end tests, so run `npm run check` locally before calling a piece of work done. CI needs no secrets. On a fork, enable workflows in the **Actions** tab first, and pushing a workflow file needs the `workflow` scope (`gh auth refresh -s workflow`).
- **Where the build differs from `docs/changes/mvp/plan.md`:**
  - **Production build for e2e:** the end-to-end tests use a production build, not the dev server. A fresh browser per test made the dev server's hundreds of files too slow.
  - **No fixed browser clock:** the browser's clock isn't fixed in e2e. The app never reads it, because "today" always comes from `/api/meta`.
  - **CSS tooltips:** row tooltips are CSS-only, not Radix, to keep tables fast.
  - **`meta.tsx`:** the plan's `api/meta.ts` is `api/meta.tsx`, because it holds a React provider.

## Known issues and ideas

- **Possible bugs found while writing tests**, not fixed yet, and no test locks them in:
  - **Deals table, close-date sort:** sorting by close date descending puts deals with no close date first, although the code's comment says they always go last. The accessor returns `""` rather than `undefined`, so `sortUndefined: "last"` never applies.
  - **Contact page:** if the timeline request fails, the page shows the loading placeholders for ever, with no error message.
  - **Pipeline board:** new data from the server that arrives during a drag is skipped. If the drag then ends with no save (cancelled, or dropped where it started), the board shows that stale data until the next refetch.
  - **Pickers:** a picker's accessible name is just its field label, such as "Organization", so a screen reader doesn't say which organization is selected.
  - **Revenue chart:** it would crash on an empty list of months. The backend always sends 12, so it can't happen today.
- **Windows and Linux are untested.** `npm run dev` and `npm test` have only been run on a Mac. `scripts/dev.mjs` uses plain Node, with `npm.cmd` and `taskkill` on Windows, but nobody has tried it there yet.
- **Why the end-to-end tests were slow:** a managed Chrome extension on the development laptop applies to every Chrome profile, including Playwright's.
  - **Measured on the same pages:** the managed Chrome took 4 to 15 seconds per page; Playwright's own Chromium took 100 to 180ms.
  - **What changed:** the tests run in parallel, each worker with its own servers and database, and `npm test` uses Playwright's Chromium.
  - **Chrome:** `npm run test:e2e:chrome` still runs them in Chrome. That takes several minutes on this laptop; on a machine without that extension, Chrome is fast as well.
- **Deprecation warning:** pytest shows a Starlette warning asking for `httpx2` in place of `httpx`. Swapping it was blocked by the permission check, since the package name couldn't be confirmed. Check `httpx2` before switching.

## Progress

- 2026-11-27: Intent clarified with the product owner and `docs/intent.md` updated (delete rules, required fields, stage probabilities, close date on Won/Lost, pipeline columns, timelines, dashboard windows, setup, sample data volume and dates). No code yet.
- 2026-11-27: `docs/spec.md` written: requirements with IDs, design (architecture, libraries, data model, API, brand tokens, screens) and verification plan. 14 concerns listed at the top with proposed answers, awaiting the product owner's confirmation. No code yet.
- 2026-11-27: Product owner confirmed every proposed answer to the concerns in `docs/spec.md`. The spec is ready to build from.
- 2026-11-27: Three dashboard and pipeline mockups added in `docs/mockups/` (1-classic, 2-focus, 3-command), each with an HTML page and a Playwright screenshot per screen. A design still has to be chosen.
- 2026-11-27: Design chosen: the Focus top bar and dashboard with the Command board, plus a Raspberry tint on late cards. It's in `docs/mockups/final/` with screenshots, and `docs/spec.md` is updated to match: R-DASH-1, R-PIPE-1, -2, -5 and -6, the new R-PIPE-8, and sections 2.5 and 2.6.
- 2026-11-27: `docs/plan.md` written: files that change, eight phases (0–7), risks and the tests that prove the work. No code yet.
- 2026-11-27: Structure revised for the long term, in `docs/spec.md` (§2.1–2.4, §2.7, §2.8, §3, R-RUN-2/3, concern 8) and `docs/plan.md`:
  - Alembic migrations from the first table.
  - The backend is grouped by business area, under `core/` and `crm/<module>/`.
  - The frontend's API types are generated from OpenAPI, and stages and today come from `GET /api/meta`.
  - Timestamps are stored in UTC.
  - No reset route in the app: the e2e tests reset with the seed command.
- 2026-11-27: **Phase 0 done.**
  - **What's in place:**
    - the npm workspace and Python project,
    - `npm run dev`, which installs what's missing, starts both servers once the backend answers, prefixes their output, and stops both on Ctrl+C,
    - the `core/` plumbing: settings, clock, database, UTC column type, errors and migrations,
    - API type generation, with a test that fails when the types are out of date,
    - Vitest, pytest, and Playwright on Chrome, with fixtures that reseed, fail on console problems and block outside requests.
  - **Tests:** `npm test` passes.
  - **Not done:** `npm run dev` was checked on a Mac only.
- 2026-11-27: **Phase 1 done.**
  - **What's in place:**
    - the CRM modules (organizations, contacts, deals, activities), each with tables, schemas, service, router and tests,
    - the initial Alembic migration, edited by hand,
    - timelines and `GET /api/meta`,
    - errors returned as `{"detail", "fields"}`,
    - regenerated API types.
  - **Tests:** 72 backend tests pass.
- 2026-11-27: **Phase 2 done.**
  - **What's in place:** the seed (40 organizations, 150 contacts, 120 deals, 282 stage changes and 428 activities, dated from today with a fixed random seed) and the `crm/dashboard` module.
  - **Checked by hand:** `npm run seed` while `npm run dev` was running.
  - **Tests:** 89 backend tests pass.
- 2026-11-27: **Phase 3 done.**
  - **What's in place:**
    - brand tokens and bundled fonts,
    - the Focus top bar, routes and the "Page not found" page,
    - the typed client with plain error messages, and `/api/meta` loaded at start,
    - shared components: table, dialogs, delete confirmation, picker, pills.
- 2026-11-27: **Phase 4 done.**
  - **What's in place:**
    - tables, record pages and forms for organizations, contacts and deals,
    - timelines with logging, editing, marking done and deleting activities.
  - **Found by the end-to-end tests:**
    - Each test's fresh browser loads hundreds of files from the dev server, which was slow, so the tests serve a production build (`npm run serve:e2e`).
    - Table re-renders were slow, so table columns are kept stable between renders and row tooltips are CSS-only.
    - A delete was refetching the deleted record's own queries, which answered 404, so deletes no longer refetch them.
  - **Tests:** 34 Vitest tests and 14 end-to-end tests pass.
  - **Note:** Chrome on this laptop runs about 3 times slower than normal, because of the managed setup and battery power. The e2e timeouts are generous for that reason.
- 2026-11-27: **Phase 5 done.**
  - **What's in place:** the pipeline board.
    - Tinted stage headers, "Add deal" in each column, compact cards, and the Open value, Expected revenue, Open deals and Late chips.
    - Late cards tinted Raspberry (R-PIPE-8).
    - Drag and drop with dnd-kit, by mouse and by keyboard: up and down within a column, left and right across columns.
    - The board updates at once; the move is then saved, and put back with a message if saving fails.
  - **Fixed along the way:**
    - The board could briefly show the server's old order after a drop.
    - A keyboard move went one column too far.
- 2026-11-27: **Phase 6 done.**
  - **What's in place:** the dashboard, as in the Focus mockup.
    - The key figures panel with the revenue line.
    - The stepped funnel and the won/lost bars.
    - Follow-ups grouped Overdue / Next 7 days, with a done checkbox.
    - The recent activity timeline.
- 2026-11-27: **Phase 7 done.**
  - **Tests:** smoke, offline and seed end-to-end tests written, and the full `npm test` run (results below).
  - **Upgrade check:** a copy of a real database opened with its 120 deals intact, still at migration `0001`.
  - **Quality pass:**
    - Contrast checked on pills, headers, buttons and links. The Lead pill text was too faint (4.31:1), so it was darkened to `#0B6683` (5.48:1).
    - Every control is a real button, link or input, with a visible focus ring.
    - The board works by keyboard.
  - **By-eye pass by the agent:** every screen, the deal form with its picker, and the delete confirmation were screenshotted in Chrome and compared with `docs/mockups/final/` and the brand. They match, with no console errors or warnings.
  - **Still to do:** success criterion 8 asks for a person to use the app end to end. That pass hasn't happened yet: run `npm run dev` and try every section and action.
- 2026-11-27: **Fixed after the full test run.** Sample entries dated today could carry times later than now, so a deal won just after seeding could appear below them in recent activity. Seeded entries dated today now fall before the current hour.
- 2026-11-27: **Final test results.** The last full `npm test` took about 15 minutes.
  - **Backend:** 90 pytest tests pass.
  - **Frontend:** the type check and 51 Vitest tests pass.
  - **End-to-end:** 22 of 23 tests pass. The one failure was Playwright failing to write its own trace file (`ENOENT` in `test-results/`), not an app or assertion failure. The same test then passed 3 times out of 3 on its own.
  - **Watch for:** on this laptop, background software and sleep have each interrupted a full run once. Use `caffeinate -i npm test` on a Mac.
- 2026-11-27: **Faster end-to-end tests.**
  - **What changed:**
    - Parallel workers, each with its own servers and database.
    - `npm run test:e2e:fast`, using Chromium.
    - The tests call the project's Python directly, not through `uv run`, which stalled with many workers at once.
    - A dnd-kit drop-animation wait in the drag tests.
  - **Results on this laptop:**
    - `npm test` passes in full: 90 backend, 51 frontend and 23 end-to-end tests, in 8.6 minutes. That was 15 to 23 minutes.
    - `npm run test:e2e:fast` passes the 23 end-to-end tests in about 10 seconds, four runs out of four.
- 2026-11-27: **The end-to-end tests now run in Playwright's Chromium by default**, as the product owner decided. Chrome stays available as `npm run test:e2e:chrome`. Global setup installs Chromium if it's missing. `docs/TECH_STACK.md`, `docs/spec.md` and `docs/plan.md` are updated to match.
- 2026-11-27: **Compared the running app with `docs/mockups/final/`** using Playwright, at the mockup's viewports, and fixed what differed.
  - **Follow-ups and recent activity** now show the organization next to the deal or contact ("Halvorsen Freight · Fleet telematics", "Ana Ruiz · Brightwell Clinics"). The dashboard API returns `organization_id` and `organization_name` for each.
  - **Follow-up due dates** read "Mon 30 Nov" ("Today" for today).
  - **The revenue line** ends with a dot on the current month.
  - **The pipeline board** uses the full window width.
  - **Screenshots:** `docs/mockups/final/app-*-before.png` and `app-*-after.png`.
  - **Tests:** `npm test` passes: 91 backend, 52 frontend and 23 end-to-end.
- 2026-11-27: **Fixes from the branch review** (`docs/REVIEW.md`).
  - **Tables keep their page** after a save or when a dialog opens. A refetch, or a status filter's new row list, used to send the table back to page 1. Search, sorting and changing the status filter still go to page 1, and if rows are removed the table moves to the last page that has any.
  - **The backend only answers `localhost` and `127.0.0.1`.** Any other Host header gets a 400, which stops a web page from reaching the app by DNS rebinding.
  - **`package-lock.json` points at the public npm registry**, not a private mirror.
  - **Laptop-specific security details** were removed from this file.
  - **Tests:** backend pytest, the frontend type check, 57 Vitest tests and the 23 end-to-end tests pass.
- 2026-11-29: **Docs reorganized for future changes.** No code changed.
  - `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`. Each future change gets its own `docs/changes/<branch name>/` with an `intent.md` and a `plan.md`.
  - `docs/spec.md` rewritten to describe the whole product as it stands today: the problem statement from the intent, the 14 concerns folded into the requirements (new R-REC-6 to 8), and what the build added since (R-RUN-7, R-TBL-7, dashboard context, CSS tooltips, panel radius, status pill colors, e2e set-up). It no longer defers to the intent.
  - `AGENTS.md`: read `docs/spec.md` first, and only the current branch's change folder.
  - `docs/REVIEW.md`: a new pass flags code that `docs/spec.md` doesn't describe.
- 2026-11-29: **Coding standards linked.** `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks each change against it.
- 2026-11-29: **Quality checks added: `npm run check`, `npm run check:quick` and `npm run format`** (spec R-RUN-8).
  - **What's in place:** Prettier, ESLint (typescript-eslint, React Hooks, jsx-a11y), ruff format and check, complexity of at most 15 per function, tsc, ty, gitleaks over files and git history, and an 80% unit test coverage gate in `npm test`. `scripts/check.mjs` runs them all and prints a summary.
  - **Fixed what they found, without weakening a rule:**
    - **Backend:** inserts use `RETURNING id`; the follow-ups list carries its due date, so it's never `None`; `Generator` return types; `pairwise()` and `next()` where ruff asked; tests that feed in bad input use `model_validate`. All 46 old `# type: ignore` comments and 16 `noqa` comments are gone.
    - **Frontend:**
      - `DealForm` and `ContactForm` were split into small named functions, to get under the complexity limit.
      - Refs are written in effects, not during render (`Board`, `DataTable`).
      - The unused `invalid` prop on `Combobox` is gone.
      - Redundant `autoFocus` props are gone, because Radix already moves focus into dialogs and pickers; a new test checks it.
      - `DataTable` takes `numericColumns` instead of a column-meta module augmentation.
      - Unused variables in the e2e tests are gone.
    - **Rule exceptions the product owner approved:** `any` for TanStack Table's column types, and the `incompatible-library` warning on `useReactTable`, both as disable comments with the reason in `DataTable.tsx`; empty `{}` in Playwright fixtures, through ESLint's own option for `e2e/` only.
  - **Frontend coverage** went from about 50% to 98.5% lines, 98.5% statements, 98.0% functions and 94.5% branches, with 36 new test files (279 tests). Backend coverage is 95%.
  - **npm registry:** the new packages came through the company mirror. `package-lock.json` was pointed back at `https://registry.npmjs.org/`.
  - **Tests:** `npm run check` passes all 10 checks: 93 backend tests, 279 frontend tests and 23 end-to-end tests.
- 2026-11-29: **Hooks added** (spec R-RUN-9).
  - **Git pre-commit, through lefthook** (`lefthook.yml`; `npm install` sets it up). It formats the staged files and puts them back in the commit. It then runs ESLint, ruff check, tsc, ty and gitleaks on the staged changes. No tests.
    - **Tested** with `npx lefthook run pre-commit` on throwaway staged files:
      - A badly formatted TS file and a badly formatted Python file were each formatted and re-staged.
      - An ESLint error, a type error, a ruff error together with a ty error, and a fake GitHub token each stopped the hook.
    - **A real `git commit`** with a lint error was refused (exit code 1), and HEAD didn't move.
    - **Outside a git repository**, the install step skips the hooks instead of failing `npm install`.
  - **Claude Code Stop hook** (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick` at the end of a turn. On failure it blocks once, with the summary and the end of each failing check. It doesn't block again while `stop_hook_active` is true.
    - **Tested by piping inputs:** with `stop_hook_active` it returned at once; a badly formatted file produced a block naming Prettier; a clean tree passed silently.
    - **Tested live** at the end of a Claude Code turn: see the next entry.
  - **Claude Code PreToolUse hook** (`.claude/hooks/protect-env.mjs`): denies Edit, Write, MultiEdit and NotebookEdit on any file named `.env`, and any Bash command whose text names `.env`. `.env.example` and `.envrc` are allowed.
    - **Tested by piping inputs:** 8 cases blocked and 6 allowed, as intended.
    - **Tested live:** a Bash command naming `.env` was blocked by the hook.
    - **Note:** the existing `Read(./.env)` rule in `.claude/settings.json` already stops the edit tools from writing `.env`, in any folder, before hooks run. For those tools the hook is a second layer.
- 2026-11-29: **The Stop hook, tested live.**
  - **What I did:** Claude Code left a badly formatted probe file and ended its turn.
  - **What happened:** the hook ran `check:quick`, blocked the stop, and sent back the summary and Prettier's output naming the file. Claude Code deleted the probe. Its next stop was allowed without the hook running the checks again.
  - **Watch for:** under very heavy load, slow frontend tests can pass Vitest's 5-second timeout, and the hook then reports a false failure. On this laptop, the security software once pushed the load average past 200. The same tests passed once it calmed down.
- 2026-11-29: **CI added** (spec R-RUN-10): `.github/workflows/ci.yml`, one job named `check`, on every push to any branch, with no secrets.
  - **Order:** check out the full history, install gitleaks 8.30.1 (checksum verified) and scan the files and git history, then set up Node 26 and uv (`astral-sh/setup-uv@v10.4.0`, latest uv), `npm ci`, and `npm run check`. On failure it uploads `playwright-report/`.
  - **The browser:** `ACCOUNTABLE_E2E_CHROME=1` makes the `chromium` project use `channel: "chrome"`, and global setup skips `playwright install chromium`. When `CI` is set, Playwright also writes an HTML report.
  - **Tested locally:** the smoke test passed in the installed Chrome with `ACCOUNTABLE_E2E_CHROME=1 CI=1`, with no Chromium download, and wrote `playwright-report/index.html`. The gitleaks download and checksum steps were run by hand. The workflow itself hasn't run on GitHub yet: push the branch and watch the run.
- 2026-11-29: **gitleaks now says where each leak is.** Without `--verbose` it printed only "leaks found: N". `--verbose` is added in `scripts/check.mjs`, `lefthook.yml` and CI, so each leak is listed with its file, line, rule (the kind of key) and fingerprint, plus commit, author and date when it's in the git history. The secret itself stays redacted, since CI logs on a public fork are public. In CI both scans now run even when the first finds a leak, so one run shows them all.
  - **Tested** on a fake GitHub token in a throwaway repo: the pre-commit command and the CI step each listed the file, line and rule, and exited 1.
- 2026-11-29: **Harness improvement step added.** `docs/IMPROVE.md` says how to improve the harness at Deploy, after the review fixes and before the merge: look at what went wrong, write down corrections for mistakes that happened twice (or add a check), remove what's out of date, then improve `docs/IMPROVE.md` itself. `AGENTS.md` points to it. No code changed.
- 2026-11-29: **Dark mode: intent and spec.** `docs/changes/dark-mode/intent.md` written and clarified with the product owner: the mode is saved in localStorage, the toggle is an icon button in the top bar, and Midnight fills become Sea Mist in dark mode. `docs/spec.md` now describes the product with dark mode: R-MODE-1–6, R-Q-3 in both modes, light and dark values for every token in §2.5 (dark contrast checked), the toggle and dark details in §2.6, how the mode works in §2.7, and new tests in §3. No code yet.
- 2026-11-29: **Dark mode: plan written.** `docs/changes/dark-mode/plan.md`: files that change, seven phases (0–6), risks and proof. Every color first becomes a token with light mode checked against a phase 0 screenshot baseline, then dark values, then the toggle. `docs/spec.md` §2.5 and §3 adjusted: the color-literal check leaves out test files, and checks that every `var(--…)` used is defined. No code yet.
- 2026-11-29: **Dark mode built** from `docs/changes/dark-mode/plan.md` (R-MODE-1–6).
  - **Phase 0, baseline:** `npm run check` passed on the untouched branch. A throwaway Playwright spec took 13 light-mode screenshots (dashboard, the three tables with a row hovered, a record page of each kind, the pipeline, the deal form, the picker, a tooltip, the delete confirmation and a toast) on the fixed day.
  - **Phases 1–2, every color a token:** about 70 color literals in CSS and TSX moved into `tokens.css`. `tokens.test.ts` checks that no color is written down anywhere else in `src` (tests aside), that every `var(--…)` used is defined, that the dark block only redefines light tokens, and that the light values match spec §2.5. Compared with the baseline at zero tolerance, every screen was pixel-identical, charts included, apart from two deliberate changes:
    - **Toasts** now take `--panel`, `--ink` and `--line`, as spec §2.6 says. In light mode their text moved from Sonner's own `#171717` to Midnight and their border from `#EDEDED` to `#E3EAEC` (781 pixels, invisible at Playwright's normal tolerance).
    - **The Qualified and Proposal headers' "expected" line** (`--header-muted-warm`) went from `#4F6A73` to `#4D6871`. The new contrast test found it at 4.42:1 on the Proposal header, below WCAG AA; it's now 4.55:1.
  - **Phase 3, dark values:** the `:root[data-theme="dark"]` block and `color-scheme` in both modes. `contrast.test.ts` works out every §2.5 text and background pair from `tokens.css`, blending tints over their surface, in both modes. Found by looking at every screen in dark mode, and fixed in `tokens.css` alone:
    - Recharts draws its hover band and line in its own `#CCCCCC`, which glared on black. New token `--chart-cursor` keeps `#CCCCCC` in light mode.
    - Dialogs, picker menus and chart tooltips had no edge, black on black. Their dark shadows now start with a 1px `--line` hairline. The three shadows stay separate tokens (`--shadow-pop`, `--shadow-menu`, `--shadow-tooltip`), because they differed in light mode already.
  - **Phase 4, switching:** `lib/theme.ts` (reads, saves and applies the mode; blocked storage means light mode, and switching still works for the visit), `ThemeToggle` in the top bar with its tooltip below the button, the inline script in `index.html`, and Sonner's `theme` in a small `ThemedToaster`, so a switch re-renders only the toaster.
  - **Phase 5, end to end:** `e2e/theme.spec.ts`, 8 tests, passes in Chromium and in the installed Chrome. With the inline script removed, the no-flash and reload tests fail, as they should. The final light-mode comparison, with the toggle taken out of the page, was pixel-identical on all 13 screens. The throwaway baseline spec and its screenshots are deleted.
  - **Screenshots:** `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`, at 1440×900, 2x, full page. They were taken from the end-to-end servers (same seed, fixed day), not with `npm run seed`, so your own `data/accountable.db` was left alone.
  - **By-eye pass by the agent, in dark mode:** every section, a record page of each kind, the board, both chart tooltips, the deal form with its errors, the picker, the native date and select controls, a tooltip, the delete confirmation, a toast, the contacts filter and "Page not found". No console errors or warnings. Light mode was checked by the pixel comparison above. **Still to do:** a person using every section and action in both modes (spec §3).
  - **`docs/spec.md`** updated to match: `--header-muted-warm`, `--chart-cursor`, the three pop shadows, the toggle's tooltip below it, chart tooltips, and the token readers in `src/test/`.
  - **Tests:** `npm run check` passes all 10 checks: 93 backend, 311 frontend (98.6% lines) and 31 end-to-end tests.
- 2026-11-29: **Dark mode: review fixes** (review against `docs/REVIEW.md`).
  - **Light toasts are back to how they were.** New tokens `--toast-ink` and `--toast-line` keep Sonner's own `#171717` text and `#EDEDED` border in light mode, and take the Sea Mist ink and `--line` values in dark mode. `--toast-ink` is in the contrast test.
  - **R-MODE-5 names its one exception**: the darker `--header-muted-warm`, needed for R-Q-3. Spec §2.5 lists the toast tokens, §2.6 says what toasts use, and §3 lists all eight `theme` end-to-end tests.
  - `ThemeToggle` has its own CSS module instead of borrowing `TopBar.module.css`. Its tests find the moon and sun by test id instead of Lucide's class names.
  - **Still to do:** a person using every section and action in both modes (spec §3).
- 2026-11-29: **Harness improved after dark mode** (`docs/IMPROVE.md`). No code changed.
  - **Twice now, a person's by-eye pass was left as "Still to do"** (the MVP and dark mode). `AGENTS.md` now says to ask the person for it at the end of Build and record the result, and that a change isn't ready to merge until then. `docs/REVIEW.md` has a **Done** pass that checks for it.
  - **Twice, a contrast failure** (the MVP's Lead pill, then the Proposal header's muted text, which the MVP's check by hand missed). No new rule: `contrast.test.ts` now catches these.
  - **`docs/IMPROVE.md`** says where to look for mistakes from earlier sessions, and keeps a **Seen once** list, so a mistake that comes back is recognized. This change's single mistakes are on it.
  - The line at the top of this file no longer says the MVP is being built.
- 2026-11-29: **Subagents: reviewer and ui-check** (spec R-RUN-11).
  - **reviewer** (`.claude/agents/reviewer.md`, Sonnet) reviews against `docs/REVIEW.md` and reports by severity. A hook in its file, `.claude/hooks/reviewer-read-only.mjs`, keeps its Bash to commands that read. It was tried by hand on 33 commands: `git diff`, `git show`, `git grep`, `grep … | head` and `&&` chains go through, while commits, checkouts, `rm`, redirection, `$(…)`, subshells, `find -exec`, `git diff --output` and `git -c` are refused.
  - **ui-check** (`.claude/agents/ui-check.md`, Sonnet) screenshots each page in both modes with the Playwright MCP server and checks it against the brand skill and this spec. It names each screenshot `.playwright-mcp/<page>-<mode>.png`, in the folder git ignores: the Playwright MCP server saves a named file relative to the project root (corrected on 2026-11-29; this line used to say it saved plain names in `.playwright-mcp/`).
  - **Still to do:** try the reviewer. ui-check has run twice on the multi-user change.
- 2026-11-29: **CI leaves out the end-to-end tests** (spec R-RUN-10). `.github/workflows/ci.yml` now runs `npm run check:quick` instead of `npm run check`. Two things only the end-to-end tests needed are gone: `ACCOUNTABLE_E2E_CHROME=1` and the step that uploaded `playwright-report/` on failure. `ACCOUNTABLE_E2E_CHROME` still works locally. `npm run check`, with the end-to-end tests, still has to pass locally before a piece of work is called done.
- 2026-11-29: **Spec split by product area.** No code changed, and nothing the spec says changed, only where it lives.
  - `docs/spec.md` is now a short summary of the whole product (the problem, sections, users, constraints and what's not in the product yet) with an index. The detail is in twelve area files in `docs/specs/`: `platform`, `records` (rules shared by every record type), `organizations`, `contacts`, `deals`, `activities`, `pipeline`, `dashboard`, `sample-data`, `look-and-feel`, `light-and-dark-mode` and `quality` (the quality bar, tests and by-eye pass, §3).
  - Every requirement ID lives in exactly one area file. Section numbers are kept in the area files' headings, such as "Data model (§2.3)", so the "spec §…" comments in the code still lead to the right place through the index.
  - `AGENTS.md`: read `docs/spec.md` first, then only the area files the change touches, and update the area files a change affects in the same change. The by-eye pass is in `docs/specs/quality.md` §3.
  - `docs/REVIEW.md`: the spec passes cover the area files, and flag an affected area file the change didn't update. The reviewer and ui-check subagents point at the area files and the renamed passes.
- 2026-11-29: **Sign-in, search and a user menu built** from `docs/changes/multi-user/plan.md`, all three phases (R-AUTH-1–10, R-SRCH-1–5, R-MODE-1–6, R-RUN-1–15, R-SEED-6).
  - **Phase 1, sign-in and the database:**
    - The backend picks its database from `ACCOUNTABLE_DB`, then `DATABASE_URL` (Postgres through psycopg, a pool of 5), then `data/accountable.db`, and reads only its environment. Every `/api` route but `/health` and `/config` needs a Supabase token, checked against Supabase's public keys (ES256 or RS256 only), fetched once and again at most once a minute. `/config` and `/me` are new. FastAPI serves `frontend/dist` with `index.html` for client routes, and `/docs`, `/redoc` and the public schema are off. Render's host is allowed when `RENDER_EXTERNAL_HOSTNAME` is set.
    - Migration `0002_who_did_what.py` adds the four who-did-what columns. Each service records the signed-in person; moving a deal records the mover on that deal only, and locks the columns' rows on Postgres. The sample data is added by "Sample data". A new database (no `alembic_version` before start-up) is seeded once, in the same transaction as the emptiness check. `npm run seed` refuses a Postgres address before making an engine.
    - The frontend loads `/api/config`, makes one Supabase Auth client, and shows the sign-in screen until someone signs in, on every route, keeping the address. Every API request carries the token; a 401 renews once and repeats, then ends the session. Record pages say who added and last changed them; timelines and recent activity say who logged each activity. Data refetches when the window regains focus.
    - `npm start`, `npm run dev:local-auth`, `scripts/stand-in-auth.mjs`, `render.yaml`, `.env.example`, `.npmrc` and the `registry` check are new. `npm run dev` reads `.env` and names a missing setting.
  - **Phase 2, search:** `GET /api/search?q=`, with each module's `search(conn, q, limit)` matching `lower(name) LIKE lower(:pattern) ESCAPE '\'`, names starting with the search first. The top bar's search box (cmdk) waits 150ms, keeps the previous results while loading, opens with `/`, and closes then clears with Esc. The tagline hides below 1440px.
  - **Phase 3, the menu:** `lib/theme.ts` now has Light, Dark and System (the default), System following the device through `matchMedia`; `index.html`'s inline script does the same before the app loads. `UserMenu` (Radix dropdown) has the name and email from `/me`, the theme choices and Sign out. `ThemeToggle` is gone. Initials come from `lib/initials.ts`, shared with the board's cards.
  - **Where the build differs from the plan:**
    - **Routes in `test_sign_in_required.py`** come from the app's own OpenAPI schema, not `app.routes`: FastAPI 0.165 keeps included routers nested and lazy, so `app.routes` holds only two entries.
    - **A body naming someone** (`created_by_name` in a create) is refused with a 422, since the request schemas forbid unknown fields, rather than saved with the token's person. A query or header naming someone else is ignored, and the token's person is recorded.
    - **`scripts/settings.mjs`** is new, shared by `dev.mjs` and `start.mjs` for reading `.env`.
    - **The stand-in runs on `127.0.0.1:5300`**, not `localhost`, so the browser, Python and Node all reach the same address.
    - **Search's SQL helpers** (`name_contains`, `starts_first`) sit in `core/fields.py` beside the LIKE patterns, so the three modules share one match and one order.
    - **With storage blocked**, supabase-js keeps the session in memory, so signing in works until a reload. The plan didn't say; the spec now does (`accounts.md` §2.7).
    - **`render.yaml`'s `ACCOUNTABLE_TZ`** is `America/New_York` as a placeholder: set it to the team's zone.
    - **`.npmrc`** was written by the user: Claude Code's permission check refused to let the agent write a file that bypasses the company npm mirror.
  - **ui-check** against `npm run dev:local-auth`, signed in as the stand-in's Ana Ruiz, in light and dark mode: no console errors or warnings, no request off the computer, and the sign-in screen, menu and search results match the spec and the brand. It found one bug, now fixed: **at exactly 1440px the top bar overflowed**, since the tagline only hid below 1440px, and the initials button hung off the bar's end with a sideways scroll. The tagline now hides below 1520px (`look-and-feel.md` updated), and a new `smoke` test checks the bar fits with no sideways scroll at 1280, 1440 and 1600px; it failed before the fix. Its other notes were expected: your local database predates this change, so its records show "Added on …" with no name (R-AUTH-9), and stage changes record nobody (`accounts.md` §2.3). Two minor notes are left: the search box's input reports `aria-expanded="true"` even with its list closed (cmdk sets it), and on the contact page a long email wraps mid-word in the details panel.
    - **Watch for:** the Playwright MCP server saved ui-check's screenshots in the repo root, not in `.playwright-mcp/`, despite plain file names. They were deleted by hand. Fixed on 2026-11-29, below.
  - **First start against Supabase's Postgres failed** (Risk 1 in the plan): `0001_initial.py` gave `activities.done` the default `0`, which Postgres refuses on a boolean ("column "done" is of type boolean but default expression is of type integer"). It's now `sa.false()`, which is still `0` on SQLite, so existing SQLite files are unaffected. Postgres rolls back the failed migration, so nothing was left half-made. Found by reading the seed for the same kind of thing: the sample data is inserted with its own ids, which on Postgres don't move the id sequences, so the first record anyone added would have clashed with id 1. The start-up seed now moves each sequence past the sample ids on Postgres. Both have a test that failed first: the Postgres rendering of the migrations now checks the boolean default, and the sequence statements are checked as Postgres SQL. Neither can be proved without a real Postgres: try `npm start` again.
  - **Tests:** `npm run check` passes all 11 checks: 171 backend (96% coverage), 379 frontend (98% lines) and 45 end-to-end tests. Every unit test runs in under half a second.
  - **Not checked yet, and needs you** (the agents can't edit `.env`):
    - Fill in `.env` as above, then run `npm run check` once with it filled in and once without, to confirm the tests never use it (success criterion 1).
    - `npm run dev` signed in against the real Supabase, and `npm start` against Supabase's Postgres for the first time (Risk 1 in the plan: no test runs Postgres).
    - **The by-eye pass** (`docs/specs/quality.md` §3): every section and action in light and dark mode, signed in against Supabase, the sign-in screen, the menu, the search results, the top bar at 1280px, a second person signed in elsewhere, and `npm start`. Record the result here. **The change isn't ready to merge until it's recorded.**
    - Then Deploy: the reviewer, review fixes, `docs/IMPROVE.md`, the merge and the first deploy to Render.
- 2026-11-29: **Second check of the multi-user change, and `docs/IMPROVE.md` run early.**
  - **Checks:** `npm run check` passed all 11 checks with nothing to fix, including 45 end-to-end tests.
  - **ui-check**, signed in as the stand-in's Ana Ruiz at 1440 x 900: every page in light and dark mode (sign-in in light only), plus the menu and search results. Nothing broken, off-brand or off-spec, no console warnings, no request off the computer. Left open: the contact page's long email still wraps mid-word. The sign-in screen showed "Your session ended. Sign in again" on first load because the browser held an expired session (R-AUTH-4, as specced). Recent activity shows no names because the local database predates this change. Screenshots are in `.playwright-mcp/ui-check-2026-11-29/`.
  - **The person corrected** `render.yaml`'s `ACCOUNTABLE_TZ` placeholder to `Australia/Sydney`.
  - **`docs/IMPROVE.md`, run before the review**, at the person's request. **Still to do:** run it again after the reviewer and the review fixes, for the review's findings.
    - **Twice: the spec's end-to-end list fell behind** (dark-mode, and now multi-user, where eight new tests weren't described). The end-to-end row of `docs/specs/quality.md` §3 now describes them. `AGENTS.md` says to describe every new end-to-end test there and to compare against the diff, and `docs/REVIEW.md`'s "Described by the spec" pass checks for it.
    - **Twice on this change: ui-check's screenshots landed in the repo root.** `ui-check.md` said a plain file name goes to `.playwright-mcp/`, but the Playwright MCP server (0.0.86) resolves a named file against the project root, and its `--output-dir` only applies to files without a name. ui-check now names files `.playwright-mcp/<page>-<mode>.png`, and `.gitignore` ignores `/*.png` as a backstop.
    - **New on the Seen once list:** writing down how a tool behaves without trying it, guessing a value only the person knows (`ACCOUNTABLE_TZ`), a breakpoint at exactly a target width (the tagline at 1440px), and a migration only SQLite had run.
    - **`docs/IMPROVE.md` itself:** it now says what to do when the review hasn't run, to check each listed mistake against the diff rather than only against what was reported, to treat values the person changed after Build as corrections, to count a mistake made twice on one change as twice, and to record each round here.
