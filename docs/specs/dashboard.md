# Spec: Dashboard

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements (§1.7)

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
  - It holds the whole team's follow-ups, not only your own.
- **R-DASH-6** **Recent activity**: the 10 latest entries, activities and stage changes together, with no entries dated after today. Each one shows a type icon, a short description, the record with its organization as links (as in R-DASH-5), and the date. An activity also shows who logged it (R-AUTH-9).
- **R-DASH-7** The dashboard reflects every change as soon as you go back to it, including a deal won on the board or a follow-up just logged. Changes made by others show when you come back to the page or the window (R-AUTH-10).

## Design

### API (§2.4)

| Method and path | Purpose |
|---|---|
| `GET /dashboard` | Key figures, the monthly series, the funnel, follow-ups and recent activity, in one response. Each follow-up and recent entry carries `organization_id` and `organization_name` for the deal's or contact's organization, and each recent activity carries `created_by_name` |

### Dashboard screen (§2.6)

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
