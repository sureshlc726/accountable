# Spec: Activities and timelines

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements

### Record (§1.2)

| Record | Fields (required in bold) | Notes |
|---|---|---|
| Activity | **type** (note, call, email), **contact or deal** (exactly one), **description**, **date**, follow-up date, done | Done only matters when there's a follow-up date |

- **R-REC-7** An activity stays on the record it was logged on. Editing an activity can change its type, description, date, follow-up date and done flag, but not its contact or deal. To move it, delete it and log it again.

### Deleting (§1.3)

- **R-DEL-4** Deleting an activity asks first and deletes only that activity.

### Timelines (§1.5)

- **R-PAGE-4** **Timelines** list entries newest first, by date. Entries on the same date are ordered by when they were entered.
  - A contact's timeline shows activities logged on the contact, plus activities logged on deals where the contact is the main contact at the time the timeline is viewed. Those carry the deal's name as a link. If a deal's main contact changes, its activities move to the new contact's timeline. If a deal has no main contact, its activities show only on the deal's timeline.
  - A deal's timeline shows its activities and its stage changes.
  - Each activity entry shows its type icon, description, date and who logged it, plus its follow-up date and state if it has one: upcoming, due today, overdue or done.
  - Each activity has Edit, Delete and Mark done, or Mark not done.

## Design

### Data model (§2.3)

```
activities      type TEXT NOT NULL CHECK IN (note, call, email),
                contact_id → contacts ON DELETE CASCADE,
                deal_id    → deals    ON DELETE CASCADE,
                CHECK exactly one of contact_id, deal_id is set,
                description TEXT NOT NULL, occurred_on DATE NOT NULL,
                follow_up_on DATE, done BOOLEAN NOT NULL DEFAULT false,
                plus who added and last changed it (§2.3 in docs/specs/records.md)
```

### API (§2.4)

| Method and path | Purpose |
|---|---|
| `POST /activities` | Create, with `contact_id` or `deal_id` |
| Timeline entries | Each activity entry in `GET /contacts/{id}/timeline` and `GET /deals/{id}/timeline` carries `created_by_name` |
| `PATCH /activities/{id}`, `DELETE /activities/{id}` | Update, mark done, delete |

### Log activity (§2.6)

- **Log activity** form, inline in the timeline panel:
  - a type toggle (Note, Call, Email),
  - a description,
  - the date, defaulting to today,
  - an optional follow-up date.
