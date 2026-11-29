# Spec: Pipeline

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements (§1.6)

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

## Design

### Pipeline screen (§2.6)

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
- **Column header**: a tinted panel (see Stage colors in `docs/specs/look-and-feel.md`) showing:
  - the stage name with the count in a small pill,
  - the total value at 20px in mono,
  - "10% · expected US$41K" for open stages, or "Closed, 100%" and "Closed, 0%" for Won and Lost.
- **Add deal**: a full-width "+ Add deal" button under each header, on `--faint`: a faint Midnight tint, or a faint Sea Mist tint in dark mode.
- **Cards** are compact cards in the panel color, 10px rounded, on the page background:
  - The first line has the deal name on the left, and the value (shortened, such as `US$88K`) and probability on the right.
  - The second line has the organization, cut short with an ellipsis if needed, then the close date and the main contact's initials in a small circle.
  - A late card is tinted Raspberry across the whole card, with a Late pill before the date and the date in Raspberry (R-PIPE-8).
  - While a card is being dragged, it tilts slightly and is raised with a shadow. A dashed placeholder shows where it will land.
