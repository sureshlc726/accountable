# Spec: Quality and verification

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements (§1.9)

- **R-Q-1** There are no errors or warnings in the browser console during normal use.
- **R-Q-2** Every page loads in under 1 second on a laptop with the full sample data.
- **R-Q-3** Text meets WCAG AA contrast, in light mode and in dark mode. Every control is a real button, link or input, works with the keyboard and has a visible focus ring.
- **R-Q-4** Every request that fails shows a plain message, such as "Couldn't save the deal. Try again." No change is lost silently.

## Verification (§3)

| Area | Tests |
|---|---|
| Backend (pytest) | Each delete rule (R-DEL-1–3). Default and hand-set probability (R-REC-2). Close date on Won/Lost through move and through PATCH (R-REC-3). Late (R-REC-4). Stage-change entries (R-REC-5). Move and positions, within a column and across columns. Contact timeline including activities on deals. Each dashboard figure against data built by hand. Seed volumes and relative dates. Validation of required fields. Only local Host headers are answered (R-RUN-7). Migrations build the same structure as the table definitions. The committed OpenAPI schema matches the app. Timestamps are stored in UTC |
| Frontend (Vitest and type check) | Every page, form and shared component, as a user sees it: tables (search, sort, paging, add, edit, delete), record pages, forms and their validation, the delete confirmation, timelines and logging activities, the board by mouse and keyboard, the dashboard's figures and charts, the top bar and routes. Also the API hooks and what each save fetches again, loading `/api/meta`, money and date formatting, `isLate`, stage styles cover every stage, `moveCard`. The mode toggle: it switches the mode, saves it, changes its icon and label, and falls back to light mode when storage is blocked. No hex, `rgb()`, `rgba()`, `hsl()` or named color appears in the app's source in `frontend/src` outside `tokens.css`, leaving out tests. Every `var(--…)` used is defined in `tokens.css`, and the dark block only redefines tokens that light mode defines. The text and background pairs in §2.5 (`docs/specs/look-and-feel.md`) reach their contrast ratios in both modes, worked out from `tokens.css` itself. `tsc --noEmit` passes against the generated API types. Coverage is at least 80% on every measure |
| End to end (Playwright, Chromium) | • start the app and land on the dashboard with data (`smoke`)<br>• create, search, sort, edit and delete on each table, then reload (`tables`, `records`)<br>• filter contacts by status<br>• drag a card across columns and within a column, by mouse and by keyboard, then reload; check the totals, the Won close date and the deals list (`pipeline`)<br>• log an activity and a follow-up, then mark it done from the dashboard (`timeline`)<br>• check the dashboard figures change after a deal is won (`dashboard`)<br>• nothing is fetched from the internet (`offline`)<br>• the seed command resets the data (`seed`)<br>• the app opens in light mode; the toggle is in the top bar on every section and switches to dark mode; dark mode is still on after a reload, and switching back to light is remembered after a reload too; a saved dark mode applies with the app's code emptied, so the page never flashes light; switching keeps the table's search, page and rows; dialogs, toasts and chart grid lines follow the mode; with storage blocked, the app opens in light mode and the toggle still works (`theme`)<br>Every test fails on any console error or warning, and on any request that leaves the computer |
| By eye | Someone uses every section and action in a real browser, the way a salesperson would, in light mode and in dark mode. They check each screen against the spec and the brand, check that light mode looks as it did before dark mode was added, and confirm there are no console errors. The result is recorded in `docs/STATUS.md` |

How the end-to-end tests run:
- Global setup runs `uv sync`, installs Playwright's Chromium if it's missing (unless `ACCOUNTABLE_E2E_CHROME` is set), and builds the frontend once.
- The tests run in parallel. Each worker starts its own backend (port 8101+n, database `data/e2e-n.db`) and its own `vite preview` of the production build (port 5201+n), so they can run while the app is open. See `e2e/servers.ts`.
- Before each test, the worker's data is reset with the seed command.
- The day is fixed at 27 Nov 2026 (`ACCOUNTABLE_TODAY`), in UTC. The browser's clock isn't fixed, because the app never reads it.
- `ACCOUNTABLE_E2E_WORKERS` sets the number of workers.
- `ACCOUNTABLE_E2E_CHROME=1` makes `npm run test:e2e` drive the installed Google Chrome, with Chromium's waits and workers, and skips installing Chromium.
- When `CI` is set, Playwright also writes an HTML report to `playwright-report/`.
