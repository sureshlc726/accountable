# Spec: Light and dark mode

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

The light and dark value of every token is in `docs/specs/look-and-feel.md`.

## Requirements (§1.10)

- **R-MODE-1** The app has a light mode and a dark mode. The theme can be Light, Dark or System, and System is the default.
- **R-MODE-2** The theme is chosen in the menu under the person's initials (R-AUTH-7, in `docs/specs/accounts.md`), so it's on every page, including "Page not found". The change happens at once, with no reload, and keeps the page as it was: the same table page, search and scroll position.
- **R-MODE-3** The choice is remembered in this browser (localStorage), so it survives a reload, signing out and a restart of the app. It belongs to the browser, not the person: two people sharing a browser share the choice. The theme is applied before the page is first drawn, so a dark page never flashes light, and the sign-in screen follows it too. A different browser, or one with storage blocked, uses System without any console error.
- **R-MODE-4** Everything follows the mode: every page and section, the sign-in screen, the top bar, the menu, the search results, tables, record pages, the board, charts and their tooltips, dialogs, comboboxes, tooltips, toasts, error messages, loading placeholders, and the browser's own controls such as date pickers, checkboxes and scrollbars.
- **R-MODE-5** Light mode keeps the light token values it had before dark mode was added. The one exception is the secondary text on the Qualified and Proposal column headers (`--header-muted-warm`), which was darkened slightly because it failed R-Q-3 (§2.5, in `docs/specs/look-and-feel.md`).
- **R-MODE-6** System follows the device's own light or dark setting. If the device's setting changes while the app is open, the app follows at once, with no reload. Light and Dark ignore the device.

## Design

### How the mode works (§2.7)

How the mode works (R-MODE-1–6):
- The storage key is `accountable.mode`, with the value `light`, `dark` or `system`. A missing or unknown value means System. Every read and write is wrapped, so blocked storage means System, with no error.
- The inline script in `index.html` reads localStorage before the stylesheet and the app load. It sets `data-theme="dark"` on `<html>` if the saved value is `dark`, or if it's System and `matchMedia("(prefers-color-scheme: dark)")` matches. Otherwise it leaves light mode alone.
- `lib/theme.ts` reads and saves the choice, and sets or clears the attribute. Under System it listens to the `prefers-color-scheme` media query and updates the attribute when the device changes, and it stops listening when Light or Dark is picked. The menu (`UserMenu`) uses it.
- Changing the theme only changes the attribute. The tokens do the rest, so no page or chart is re-rendered and nothing else is lost.
- A browser that saved `light` or `dark` before this change keeps that choice.
