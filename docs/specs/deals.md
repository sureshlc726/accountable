# Spec: Deals

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements

### Record (§1.2)

| Record | Fields (required in bold) | Notes |
|---|---|---|
| Deal | **name**, **stage**, **value** (US$, 0 or more), probability (0–100%), close date, organization, main contact | The main contact can be anyone; they don't have to belong to the deal's organization |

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

### Deleting (§1.3)

- **R-DEL-3** Deleting a deal deletes its activities and its stage-change entries.

### Deals table (§1.4)

- **R-TBL-6** On the Deals table, a late deal's close date is shown in Raspberry with a "Late" label.

### Deal page (§1.5)

- **R-PAGE-3** **Deal page**: the deal's details, with stage, value, probability, expected revenue (value times probability), close date and a Late label if it's late. It links to the organization and the main contact, and has a timeline. You can log an activity from the page.

## Design

### Data model (§2.3)

```
deals           name TEXT NOT NULL,
                stage TEXT NOT NULL CHECK IN (new, qualified, proposal, negotiation, won, lost),
                value_cents INTEGER NOT NULL CHECK >= 0,
                probability INTEGER NOT NULL CHECK 0..100,
                close_date DATE,
                position INTEGER NOT NULL,          -- order within its stage column, 0 = top
                organization_id → organizations ON DELETE SET NULL,
                contact_id      → contacts      ON DELETE SET NULL,
                plus who added and last changed it (§2.3 in docs/specs/records.md)

stage_changes   deal_id → deals ON DELETE CASCADE,
                from_stage TEXT NOT NULL, to_stage TEXT NOT NULL, changed_at DATETIME NOT NULL
```

### API (§2.4)

| Method and path | Purpose |
|---|---|
| `GET /deals` | All deals, with organization and contact names, `is_late` and `activity_count` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` on `/deals` | As above. A stage change through PATCH follows R-REC-2, R-REC-3 and R-REC-5 |
| `POST /deals/{id}/move` | Body `{stage, index}`. Moves a card on the board. In one transaction it updates the stage, probability, close date and positions, records the stage change, and records the person as the last to change the moved deal. Returns the deals in the affected columns |
| `GET /deals/{id}/timeline` | Activities and stage changes |

- **How a deal moves.** `index` is the card's place in the target column after the move. The service:
  1. takes the card out of its old column and closes the gap,
  2. puts it at `index` in the new column,
  3. renumbers that column from 0.

  Every move is made in one transaction. If the stage is the same, only positions change and no stage-change entry is made.

  Several people can move cards at once. On Postgres the move first locks the rows of the columns it touches (`SELECT … FOR UPDATE`), so two moves at the same moment can't give two cards the same place; the second waits for the first. SQLite already lets only one write through at a time.

### Stages in the frontend (§2.7)

The backend owns the stages, their order and their probabilities. The frontend gets them from two places:
- the generated types, where the stage is a union type,
- `GET /meta`, for the probabilities and today's date.

It keeps only how each stage looks, in `lib/stageStyles.ts`. That file is typed as `Record<Stage, …>`, so a stage added on the backend fails the type check until it has a color.
