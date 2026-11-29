# Spec: Records, tables and the API

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

The rules shared by every record type. Each record type's own fields, rules, page, table and routes are in its area file: `docs/specs/organizations.md`, `docs/specs/contacts.md`, `docs/specs/deals.md` and `docs/specs/activities.md`.

## Requirements

### Records (§1.2)

- **R-REC-1** Every record can be created, viewed, edited and deleted. Required fields are checked in the form and again by the backend. The form shows field-level errors in plain words, such as "Enter a name".
- **R-REC-6** **Today** is the date on the server's clock, in the team's time zone. The whole team shares the one "today", wherever each person is. It's used for the close date on Won or Lost, late deals, overdue follow-ups and the sample data's dates. The backend works it out in one place and gives it to the frontend through `GET /api/meta`, so the two never disagree. The browser never reads its own clock for a business date.
  - The team's time zone is `ACCOUNTABLE_TZ`, an IANA name such as `America/New_York`, set in `render.yaml` (R-RUN-14). When it isn't set, as under `npm run dev`, it's the computer's own time zone.

### Deleting (§1.3)

Every delete opens a confirmation that names the record and says what will happen to the records linked to it, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."

### Tables (§1.4)

- **R-TBL-1** Each table has:
  - a search box,
  - sortable column headings (click once for ascending, again for descending),
  - an "Add" button,
  - Edit and Delete on each row,
  - 25 rows per page, with page controls and a count, such as "Showing 1–25 of 150". Search and sorting cover every row, not just the page on screen.
- **R-TBL-2** Search is case-insensitive and matches anywhere in the text. It checks these fields:
  - Organizations: name, industry and website.
  - Contacts: name, email, phone, job title and organization.
  - Deals: name, organization and main contact.
- **R-TBL-3** Clicking a record's name opens its page.
- **R-TBL-5** Each table has default columns and a default sort:

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, A–Z |
| Contacts | Name, Status, Organization, Job title, Email, Phone | Name, A–Z |
| Deals | Name, Stage, Value, Probability, Close date, Organization, Main contact | Close date, soonest first |

- **R-TBL-7** A table keeps its page after a save, a refetch or a dialog opening. Searching, sorting and changing the status filter go back to page 1. If rows are removed, the table moves to the last page that has any.

## Design

### Data model (§2.3)

All tables have `id` (integer primary key), `created_at` and `updated_at`. Organizations, contacts, deals and activities also record who added them and who last changed them, in `created_by_id`, `created_by_name`, `updated_by_id` and `updated_by_name` (R-AUTH-9, design in `docs/specs/accounts.md`).

The same tables and migrations run on SQLite, for `npm run dev` and the tests, and on Postgres on Supabase, for the built app (R-RUN-2). Only SQLAlchemy Core column types that behave the same on both are used.
- On SQLite, every connection turns on `PRAGMA foreign_keys = ON`, WAL mode and a busy timeout.
- On Postgres, foreign keys are always on.
- The delete rules are also enforced inside a transaction in the service layer, so they don't depend on the database alone.

Each table is defined in its own module (`backend/crm/<module>/tables.py`) on one shared `MetaData`, which carries a naming convention for constraints so migrations get stable names. `backend/registry.py` imports every module's tables, so Alembic and the tests see the whole database. The first Alembic migration, `0001_initial.py`, creates everything below. Every later change to the structure is a new migration, reviewed by hand.

There are two kinds of time:
- **Timestamps** (`created_at`, `updated_at`, `changed_at`) are moments in time.
  - They are stored in UTC as ISO 8601 text with the offset, such as `2026-11-27T03:15:00+00:00`, through a column type that refuses a time with no zone.
  - The frontend shows them in the viewer's local time.
- **Calendar dates** (`close_date`, `occurred_on`, `follow_up_on`) are business days with no time and no zone, stored as `YYYY-MM-DD`. They're compared with "today" from the clock.

- Money is stored as whole cents and sent to the frontend as cents. It's shown in whole dollars.
- Indexes are on every foreign key, on `deals(stage, position)` and on `activities(follow_up_on, done)`.
- Every migration, from `0001_initial.py` on, runs on both SQLite and Postgres. The who-did-what columns come in a second migration, `0002_who_did_what.py`.

### API (§2.4)

All routes are under `/api` and use JSON. Errors come back with a 4xx code as `{"detail": "..."}`. Validation errors add `"fields"`, which maps each field name to its message, such as `{"name": "Enter a name"}`, so the form can show each error next to its field.

Every route needs a sign-in token in an `Authorization: Bearer` header, except `/health` and `/config`. Without a valid one, it answers 401 with `{"detail": "Sign in to continue"}` (R-AUTH-5). The sign-in routes, `/config` and `/me`, are in `docs/specs/accounts.md`, and `/search` is in `docs/specs/search.md`.

| Method and path | Purpose |
|---|---|
| `GET /health` | Open without a token. `{"status": "ok"}`; the dev runner, the tests and Render wait for it |
| `GET /meta` | Today's date and the time zone used, plus the stages in order, each with its label, default probability and whether it's open or closed. The frontend loads this once and uses it for late checks, default dates and the board's instant updates |

- The frontend fetches the full lists. TanStack Table then searches, sorts and paginates them in the browser, which is instant at this volume.
- Every record in a response carries who added it and who last changed it (§2.4 in `docs/specs/accounts.md`).

### Tables (§2.6)

- A single panel holds the toolbar, the table and the pagination.
  - The toolbar has the search box on the left, the filter chips (on Contacts), and "Add" as a Sea Green button on the right.
- The table header is sticky, and the sort arrows sit next to the heading text.
- Rows are 48px high. Edit and Delete are icon buttons with CSS tooltips at the end of the row, always visible.
- Empty search results say "No contacts match 'xyz'", with a button to clear the search.

### Record pages (§2.6)

- At the top: a breadcrumb such as "Contacts / Ana Ruiz", the name, a status or stage pill, and Edit and Delete buttons.
- Two columns below that:
  - On the left, a details panel, followed by the linked records (contacts or deals) as compact lists. At the foot of the details panel, in `--ink-muted`, a line says who added the record and who last changed it, with the dates (R-AUTH-9).
  - On the right, the timeline, with "Log activity" at the top.

### Forms (§2.6)

- Forms open in a Radix dialog that is 480px wide, with the label above each field. Dialogs sit on `--panel` over `--overlay`, and comboboxes and date fields follow the mode.
- Organization and contact pickers are searchable comboboxes.
- Pressing Enter saves and Esc cancels.
- The save button reads "Save deal", "Save contact" and so on.

### Delete confirmation (§2.6)

- A Radix alert dialog shows the consequence text from 1.3.
- The confirm button is Raspberry and says "Delete", and Cancel is focused first.
