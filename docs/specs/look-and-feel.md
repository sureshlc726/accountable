# Spec: Look and feel

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Brand tokens, type and colors (§2.5)

**Brand tokens** live in `frontend/src/styles/tokens.css` as CSS custom properties. It's the only file in `frontend/src` where a color is written down.

- `:root` holds the light values, and `:root[data-theme="dark"]` holds the dark ones. The mode shown is the `data-theme` attribute on `<html>` (R-MODE-3), whether it was picked as Light or Dark or comes from the device under System. Each mode also sets `color-scheme`, so the browser's own controls follow it.
- Every color, tint, shadow and overlay is a `var(--…)` token. That covers the CSS Modules, `global.css` and the colors set in TSX: charts, stage styles and toasts. No hex, `rgb()`, `rgba()`, `hsl()` or named color appears anywhere else in the app's source in `frontend/src`, and a test checks this (§3, in `docs/specs/quality.md`). Tests may name colors, to check the token values. Nothing is overridden for dark mode outside `tokens.css`.
- Dark mode follows the brand's dark surfaces: a `#04232E` page, black panels and cards, and Sea Mist ink.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, tables, dialogs, the top bar, chart tooltips, toasts |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Headings and body text |
| `--ink-muted` | `#4F6A73` | `#8DA3AA` | Secondary text, labels, chart axes |
| `--line` | `#E3EAEC` | `#1E3A44` | Row dividers, button outlines and chart grid lines |
| `--inverse` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | A solid fill that stands out on the page: the current section in the top bar, the initials button, the Negotiation header and stage marks, selected filter chips and activity types, and CSS tooltips |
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
| `--hover` | `#F6F9F9` | `#0B1E24` | Button hover, and the picked item in the menu and the search results |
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
| `--shadow-pop`, `--shadow-menu`, `--shadow-tooltip` | Today's soft Midnight shadows, one per kind, as before | Black shadows at about twice the strength, with a 1px `--line` hairline, because black on a black panel has no edge | Dialogs; picker menus, the menu under the initials and the search results; chart tooltips |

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
- Instrument Serif is used only for the tagline beside the wordmark, "Your customers and sales, in one place", on the sign-in screen and in the top bar, and for empty-state lines.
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
- Labels are short and plain, such as "Add deal", "Log activity", "Mark done" and "Sign out". There are no exclamation marks.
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

## Layout and screens (§2.6)

The app is built for laptop and desktop screens from 1280px wide. Below that, it holds its layout and the page scrolls sideways.

The design is in `docs/mockups/final/`, with a screenshot beside each page. It takes the "Focus" mockup's top bar and dashboard and the "Command" mockup's board, and adds the late-card tint. The other three mockups are kept for reference. The mockups are in light mode, and come from before sign-in, search and the menu were added. Dark mode has no mockup of its own: it's the same layout with the dark token values. The search box, the menu and the sign-in screen have no mockup: they're described here and in their area files.

```
┌──────────────────────────────── top bar, floating ────────────────────────────────┐
│ Accountable  tagline  (● Dashboard) Organizations Contacts Deals Pipeline         │
│                                            [🔍 Search      /]  [+ Add deal]  (AR) │
└───────────────────────────────────────────────────────────────────────────────────┘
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
  - On the right, in this order: the search box (R-SRCH-1, `docs/specs/search.md`), "Add deal" as a Sea Green button, and the round button with the person's initials that opens the menu (R-AUTH-7, `docs/specs/accounts.md`). The theme is chosen in that menu; the top bar has no mode button of its own.
  - Everything fits on one line from 1280px wide. Below 1520px the tagline is hidden, to make room for the search box and the initials, so the bar fits on 1280px and 1440px screens. The wordmark stays.
- **Sign-in screen**: signed out, the sign-in screen takes the place of the whole page, top bar included (R-AUTH-1, design in `docs/specs/accounts.md`).
- **Routes** (each one shows the sign-in screen when signed out):
  - `/` Dashboard
  - `/organizations`, `/organizations/:id`
  - `/contacts`, `/contacts/:id`
  - `/deals`, `/deals/:id`
  - `/pipeline`
  - Any unknown route shows a short "Page not found" with a link home.

The screens of each area are in its file: the dashboard in `docs/specs/dashboard.md`, the board in `docs/specs/pipeline.md`, tables, record pages, forms and the delete confirmation in `docs/specs/records.md`, logging an activity in `docs/specs/activities.md`, the sign-in screen and the menu in `docs/specs/accounts.md`, and the search box in `docs/specs/search.md`.

### Feedback (§2.6)

- A toast shows after each save or delete, such as "Deal saved" or "Contact deleted".
- Errors show in a Raspberry toast with the reason.
- Toasts use `--panel`, `--toast-ink` and `--toast-line`, which keep Sonner's own colors in light mode, and error toasts use `--alert-deep` with white text, so they follow the mode. Sonner's own `theme` follows it too.
- While data loads, placeholder shapes in `--skeleton` take the place of the content. Spinners are not used.
