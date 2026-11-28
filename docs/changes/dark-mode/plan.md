# Plan: dark mode

Built from `intent.md` and `docs/spec.md` (R-MODE-1–6, R-Q-3, §2.5–2.7, §3). No new dependencies. Each mode is a set of CSS custom properties chosen by a `data-theme` attribute on `<html>`, so the plan needs no library.

The work comes in two parts. First, every color moves into `tokens.css` with light mode unchanged. Then dark values and the toggle are added on top. Most of the risk is in the first part.

## Files that change

All paths are under `frontend/` unless they start with `e2e/` or `docs/`.

**New**

| File | What it holds |
|---|---|
| `src/lib/theme.ts` | `readMode()`, `setMode(mode)`, `subscribe(listener)` and a `useMode()` hook (`useSyncExternalStore`). It reads and writes localStorage key `accountable.mode` (`light` or `dark`) inside try/catch, and sets or clears `data-theme="dark"` on `<html>` |
| `src/lib/theme.test.ts` | Unit tests for `theme.ts` |
| `src/components/ThemeToggle.tsx` | The round icon button: Lucide `Moon` or `Sun`, an aria-label and a `Tip` reading "Switch to dark mode" or "Switch to light mode" |
| `src/components/ThemeToggle.test.tsx` | Unit tests for the toggle |
| `src/styles/tokens.test.ts` | Scans `src` for color literals outside `tokens.css`, checks every `var(--…)` used is defined, and checks the dark block only redefines light tokens. It also checks the light values match the §2.5 table |
| `src/styles/contrast.test.ts` | Parses `tokens.css` and checks the WCAG contrast of each text and background pair in §2.5, in both modes, blending tints over the surface they sit on |
| `e2e/theme.spec.ts` | The end-to-end test for the toggle and remembering the mode (success criterion 2) |
| `docs/changes/dark-mode/*.png` | Dashboard and pipeline, light and dark (success criterion 3) |

**Changed**

| File | Change |
|---|---|
| `index.html` | A few lines of inline script in `<head>` that read `accountable.mode` and set `data-theme="dark"` before the app loads. It's wrapped in try/catch, so blocked storage leaves light mode |
| `src/styles/tokens.css` | Add the new light tokens from §2.5, which keep today's values: `--inverse`, `--on-inverse`, `--on-inverse-muted`, `--on-accent`, `--on-deep`, `--info-text`, `--link`, the supporting tokens and the shadows. `--nav-active` and `--mist` are removed. Add `color-scheme: light`, then a `:root[data-theme="dark"]` block with the dark values and `color-scheme: dark` |
| `src/styles/global.css` | Button hovers, input outline, Late pill, tooltip (`.tip::after` goes to `--inverse` and `--on-inverse`), links (`--link`). Every literal becomes a token |
| `src/components/TopBar.tsx`, `TopBar.module.css`, `TopBar.test.tsx` | Render `ThemeToggle` just left of "Add deal". The current-section pill uses `--inverse` and `--on-inverse` |
| `src/components/Dialog.module.css` | `--overlay`, `--shadow-pop` |
| `src/components/Combobox.module.css` | `--input-line`, `--shadow-pop` |
| `src/components/DataTable.module.css` | `--row-hover` |
| `src/components/Timeline.module.css` | The selected activity type uses `--inverse` and `--on-inverse`, "Today" uses `--today-tint`, "Overdue" uses `--on-deep` |
| `src/components/Display.tsx` | The loading placeholder uses `--skeleton`. Stage dots and status pills get their colors from the token-based stage styles |
| `src/features/pipeline/Pipeline.module.css`, `Board.tsx` | Count pills (`--count`, `--count-inverse`), "+ Add deal" (`--faint`, `--faint-strong`), card and late-card shadows, the drop outline (`--drop-line`). The `.dark` class for the Negotiation header is renamed `.inverse`, so it isn't confused with dark mode |
| `src/features/contacts/ContactsPage.module.css` | Selected filter chip: `--inverse` and `--on-inverse` |
| `src/features/dashboard/Dashboard.module.css` | The Overdue count pill: `--on-deep` |
| `src/features/dashboard/Charts.tsx` | The `GRID`, `SEA`, `SEA_TEXT` and `SLATE` constants become `var(--line)`, `var(--primary)`, `var(--primary-text)` and `var(--neutral)`. Dot outlines use `var(--panel)`, funnel text `var(--ink)`, and the bar hover band `var(--faint)`. The tooltip gets `background: var(--panel)`, `color: var(--ink)` and `boxShadow: var(--shadow-pop)` |
| `src/lib/stageStyles.ts`, `stageStyles.test.ts` | Only `var(--…)` values. Negotiation uses `--inverse`, `--on-inverse` and `--on-inverse-muted`, and headers use `--header-*`. Status pills use `--status-*` with `--info-text`, `--secondary-text` and `--primary-text`. The test checks token names instead of hex |
| `src/lib/forms.ts`, `forms.test.tsx` | Error toast style: `var(--on-deep)` in place of `#fff` |
| `src/App.tsx` | `<Toaster theme={useMode()} …>`, with toast colors taken from `--panel`, `--ink` and `--line` |
| Existing tests that assert a hex color for a component | Updated to assert the token the component now uses. The literal scan leaves out test files, so `tokens.test.ts` and `contrast.test.ts` can name the expected values |
| `docs/spec.md` | Already describes the product with dark mode. At the end, check it against what was built and correct any differences |
| `docs/STATUS.md` | A progress entry per phase |

## Order of work

Every phase ends with `npm run check:quick` passing. Phases 1 and 2 also end with the light-mode comparison from phase 0 showing no difference. Tests are written before the code they test.

**Phase 0: baseline**

1. Run `npm run check` on the untouched branch, to start from green.
2. Write a throwaway Playwright spec, `e2e/light-baseline.spec.ts`, which is untracked and never committed. It visits every screen in light mode using the e2e servers and the fixed day, 27 Nov 2026, at 1440×900:
   - the dashboard,
   - the three tables, with a row hovered,
   - a record page of each kind,
   - the pipeline,
   - the deal form, the delete confirmation and a toast.

   It calls `toHaveScreenshot` with the top bar's toggle masked.
3. Run it with `--update-snapshots` to record the baseline. The snapshots stay out of git.

**Phase 1: CSS colors become tokens (light mode unchanged)**

1. Write `tokens.test.ts`. It fails at first and lists every literal it finds.
2. Add the new light tokens to `tokens.css`, each with exactly today's value.
3. Replace each literal in `global.css` and the CSS Modules. Move the white-text-on-`--ink` places to `--inverse` and `--on-inverse`, and primary-button text to `--on-accent`. Rename `.dark` to `.inverse`.
4. Run the baseline spec. Every screen must match.

**Phase 2: TSX colors become tokens (light mode unchanged)**

1. Update `stageStyles.test.ts` to expect token names, then change `stageStyles.ts`.
2. Change `Charts.tsx`, `Display.tsx` and `forms.ts`, and the toast colors in `App.tsx`.
3. `tokens.test.ts` now passes: no literal is left outside `tokens.css`.
4. Run the baseline spec again. Every screen must match, including the charts.

**Phase 3: dark values**

1. Write `contrast.test.ts` with the §2.5 pairs for both modes. The light pairs pass at once. The dark pairs fail until the dark block exists.
2. Add the `:root[data-theme="dark"]` block and `color-scheme` to `tokens.css`.
3. Look at every screen in a real browser with `data-theme="dark"` set by hand in devtools. Fix anything that doesn't follow the mode, adding a token if one is missing (never an override in a component).

**Phase 4: switching modes**

1. Write `theme.test.ts`, then build `lib/theme.ts`.
2. Write `ThemeToggle.test.tsx` and the new `TopBar.test.tsx` case, then build `ThemeToggle` and add it to the top bar.
3. Add the inline script to `index.html`. Check that it uses the same key and values as `theme.ts`.
4. Make the `Toaster`'s `theme` follow `useMode()`.

**Phase 5: end-to-end, screenshots and the light check**

1. Write `e2e/theme.spec.ts` and run it in Chromium and in installed Chrome (`npm run test:e2e:chrome`).
2. Run the phase 0 baseline spec one last time, with the toggle masked. Then delete it and its snapshots.
3. Seed with `npm run seed` and run `npm run dev`. Capture the dashboard and the pipeline in light and dark mode at 1440×900 with the Playwright browser, as the mockups were. Save them as `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
4. Do the by-eye check from §3 in both modes, covering every section and action, with no console errors. Record the result in `docs/STATUS.md`.

**Phase 6: wrap up**

1. Run `npm run check`. It must pass in full.
2. Check `docs/spec.md` against what was built, and fix any differences.
3. Add the final entry to `docs/STATUS.md`.

## Risks

| Risk | What we do about it |
|---|---|
| **Light mode drifts** while about 35 literals become tokens, through a wrong value, a missed hover state or a changed shadow. The intent requires light mode to look exactly the same | Each new light token copies today's value exactly. The phase 0 screenshot comparison runs after phases 1, 2 and 5, against the fixed day, and covers hovers, dialogs and toasts. `tokens.test.ts` also pins the §2.5 light values |
| **Code that assumes `--ink` is dark.** Tooltips, selected chips, the activity type toggle and primary buttons put white or `--ink` text on `--ink` or Sea Green. If `--ink` simply flips to Sea Mist, they break in dark mode | They move to `--inverse`, `--on-inverse` and `--on-accent` in phase 1, while light mode can still be compared. The contrast test covers those pairs in dark mode |
| **Recharts with `var(--…)`.** SVG presentation attributes such as `stroke` and `stopColor` accept `var()` in Chrome. Recharts could also copy a color into its legend or tooltip | The phase 2 screenshot comparison shows the charts unchanged in light mode. The e2e test checks the grid line's computed stroke changes with the mode. The phase 3 by-eye pass covers the legend and the tooltip in dark mode |
| **Recharts' own defaults**: tooltip label and border, cursor, and axis tick color | Axis ticks already use `.axis`, with `fill: var(--ink-muted)`. The tooltip gets `background`, `color` and `border` from tokens, and the cursor gets `--faint`. Phase 3 looks at each one |
| **Sonner's built-in theme** sets its own toast colors and borders, which could beat ours | `theme` follows `useMode()`, and our token styles go in `toastOptions.style`, which takes precedence. Both the save toast and the error toast are checked in each mode |
| **A flash of light** before the app loads in dark mode | The inline script runs in `<head>` before the stylesheet and the bundle. The e2e test proves this by serving an empty JS bundle on reload: the page must still be dark |
| **localStorage blocked or holding a junk value** throws, or leaves a broken mode, and R-Q-1 forbids console errors | Every read and write in `theme.ts` and the inline script is in try/catch, and any value but `dark` means light. A unit test and an e2e test cover a throwing storage |
| **The storage key is written twice**, in the inline script and in `theme.ts`, and the two could drift | The e2e reload test fails if they disagree. A comment in each names the other |
| **Native controls** (date inputs, checkboxes, scrollbars) stay light | `color-scheme` is set in each mode's block. The by-eye pass opens a date picker in dark mode |
| **Weak dark values that pass contrast but look poor.** The New header is 1.5:1 against the page, and shadows barely show on black panels | Phase 3 looks at every screen. The tint and shadow tokens can be adjusted inside `tokens.css` alone, as long as the contrast test still passes. Any change goes back into §2.5 |
| **The literal scan is too broad or too narrow**: flagging an issue number like `#123` in a comment, or missing named colors | It checks the app's `.ts`, `.tsx` and `.css` files, leaving out tests, and matches hex, `rgb()`, `rgba()`, `hsl()` and the named colors `white` and `black`. A unit test of the scanner covers both a real literal and a `#123` comment |
| **Coverage** drops below 80% | `theme.ts` and `ThemeToggle` have full unit tests, including the storage failure branches |

## Proof

**Unit tests (Vitest)**

- `lib/theme.test.ts`
  - Starts in light mode with empty storage.
  - Reads a saved `dark`.
  - Treats any other saved value as light.
  - Treats storage that throws on read as light, with no error.
  - `setMode("dark")` sets `data-theme="dark"` on `<html>` and saves `dark`. `setMode("light")` removes the attribute and saves `light`.
  - Switching still works when storage throws on write.
  - Subscribers are told about each change, and `useMode()` re-renders with the new mode.
- `components/ThemeToggle.test.tsx`
  - In light mode it shows a moon, labelled "Switch to dark mode".
  - A click turns dark mode on, saves it, and changes to a sun labelled "Switch to light mode".
  - A second click goes back to light.
  - It works from the keyboard (Enter and Space).
- `components/TopBar.test.tsx` (new case): the toggle sits between the sections and "Add deal".
- `styles/tokens.test.ts`
  - No hex, `rgb()`, `rgba()`, `hsl()` or named color appears in the app's source in `src` outside `tokens.css`. Test files (`*.test.ts(x)`, `src/test/`) are left out, because they name colors on purpose. The scanner itself is tested on a real literal and on a `#123` comment.
  - Every `var(--…)` used in `src` is defined in `tokens.css`.
  - The dark block only redefines tokens that light mode defines.
  - The light values of the §2.5 tokens equal the spec's table, unchanged from before.
- `styles/contrast.test.ts`: every §2.5 text and background pair reaches at least 4.5:1 in both modes, worked out from `tokens.css`. This includes the pills, header tints, late tint, `--inverse` and the deep shades, with tints blended over their surface.
- `lib/stageStyles.test.ts`: every stage and status has a style made only of tokens, and Negotiation uses `--inverse`.
- Existing tests for the charts, `Display`, `forms` and `App` still pass, now asserting tokens where they asserted hex.

**End-to-end (Playwright, `e2e/theme.spec.ts`)**

Every test also fails on any console error or warning, as all e2e tests do.

1. **Opens in light mode.** On a fresh browser, `<html>` has no `data-theme`, the page background is `rgb(240, 244, 245)`, and the toggle reads "Switch to dark mode".
2. **The toggle is on every page.** The test visits the dashboard, Organizations, Contacts, Deals, Pipeline, a deal's page and an unknown route, and the toggle is visible in the top bar on each.
3. **Switches and remembers dark mode** (success criterion 2):
   - A click sets `data-theme="dark"`, the page background becomes `rgb(4, 35, 46)` and the toggle reads "Switch to light mode".
   - After a reload, it's still dark.
4. **Switches back and remembers light mode.** Click again, reload: light mode, and localStorage holds `light`.
5. **No flash of light.** With dark saved, the test reloads while serving an empty JS bundle. `<html>` still has `data-theme="dark"`, so the inline script set it before any app code ran.
6. **Keeps the page as it was.** On Contacts, the test searches and goes to page 2, then switches mode. The search, the page and the rows are unchanged.
7. **Everything follows the mode.** In dark mode:
   - the deal dialog's panel is black,
   - a saved deal's toast has a dark background,
   - a dashboard chart's grid line has a different computed stroke from light mode.
8. **Blocked storage.** With `localStorage` set to throw, the app opens in light mode, the toggle still switches for the session, and there are no console errors.

**Also**

- The light-mode screenshot comparison from phase 0 shows no difference after phases 1, 2 and 5, with only the toggle masked.
- The four screenshots are saved in `docs/changes/dark-mode/` (success criterion 3).
- The by-eye check in both modes is recorded in `docs/STATUS.md`.
- `npm run check` passes (success criterion 1).
