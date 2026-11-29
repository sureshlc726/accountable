# Spec: Light and dark mode

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

The light and dark value of every token is in `docs/specs/look-and-feel.md`.

## Requirements (§1.10)

- **R-MODE-1** The app has a light mode and a dark mode. Light mode is the default.
- **R-MODE-2** A toggle in the top bar switches between them, so it's on every page, including "Page not found". The switch happens at once, with no reload, and keeps the page as it was: the same table page, search, open dialog and scroll position.
- **R-MODE-3** The choice is remembered in this browser (localStorage), so it survives a reload and a restart of the app. The saved mode is applied before the page is first drawn, so a dark page never flashes light. A different browser, or one with storage blocked, opens in light mode without any console error.
- **R-MODE-4** Everything follows the mode: every page and section, the top bar, tables, record pages, the board, charts and their tooltips, dialogs, comboboxes, tooltips, toasts, error messages, loading placeholders, and the browser's own controls such as date pickers, checkboxes and scrollbars.
- **R-MODE-5** Light mode looks exactly as it did before dark mode was added, apart from the toggle. The one exception is the secondary text on the Qualified and Proposal column headers (`--header-muted-warm`), which was darkened slightly because it failed R-Q-3 (§2.5, in `docs/specs/look-and-feel.md`).
- **R-MODE-6** The device's own dark mode setting is ignored. Only the toggle changes the mode.

## Design

### How the mode works (§2.7)

How the mode works (R-MODE-1–6):
- The inline script in `index.html` reads localStorage before the stylesheet and the app load. If the saved value is `dark`, it sets `data-theme="dark"` on `<html>`. Otherwise it leaves light mode alone.
- `lib/theme.ts` reads and saves the mode, and sets or clears the attribute. The toggle in the top bar (`ThemeToggle`) uses it.
- Both use the storage key `accountable.mode`, with the value `light` or `dark`. Every read and write is wrapped, so blocked storage means light mode, with no error.
- Switching only changes the attribute. The tokens do the rest, so no page or chart is re-rendered and nothing else is lost.
