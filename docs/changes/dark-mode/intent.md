# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- The toggle is a round Lucide icon button in the top bar, just left of "Add deal": a moon in light mode, a sun in dark mode. It has a CSS tooltip and an aria-label such as "Switch to dark mode".
- Dark mode uses the brand's dark surfaces: a `#04232E` page, black panels and cards, and Sea Mist ink.
- The things filled with solid Midnight in light mode, the current-section pill in the top bar and the Negotiation column header, become a Sea Mist fill with Midnight text in dark mode.

## Constraints

- Light mode stays the default, and the app remembers the choice in this browser's localStorage. The frontend changes; the backend doesn't. The saved mode applies before the first paint, so the page never flashes light. A different browser starts in light mode.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
