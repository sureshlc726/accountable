# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. Where the two disagree, the intent wins and this spec should be fixed. The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## Concerns

The intent leaves the points below open, or its rules pull against each other. Each one had a proposed answer, and the rest of this spec is written to that answer. The product owner confirmed all of the proposed answers on 2026-11-27, so they're now decisions.

1. **"No internet" and Google Fonts.** The brand fonts come from Google Fonts, but the app must work offline. *Decided:* bundle the fonts with the app from the Fontsource npm packages and never load them from fonts.googleapis.com. Also, the first run of `npm run dev` has to download dependencies, so it needs the internet once. After that, the app works offline.
2. **Six stages and five brand colors.** The brand has five accent colors, Raspberry is kept for alerts, and the pipeline has six stages. *Decided:* New is Cerulean, Qualified is Marigold, Proposal is Coral, Negotiation is Midnight, Won is Sea Green and Lost is a neutral slate. Raspberry is used only for late deals, overdue follow-ups and deleting.
3. **White text on Cerulean and Raspberry is too faint at small sizes.** The brand puts white text on both colors. Small white text measures 3.96:1 on Cerulean and 3.62:1 on Raspberry, below the 4.5:1 minimum for readable text. *Decided:* buttons and pills with white text use slightly deeper shades of the same colors, Cerulean `#0E7799` and Raspberry `#D12A55`. The full-strength colors are kept for large text, chart marks and icons.
4. **Moving a deal out of Won or Lost.** The intent says moving a deal to Won or Lost sets its close date to today, but it doesn't say what happens if the deal is dragged back to an open stage. *Decided:* keep the close date as it is. The deal becomes late from the next day unless someone edits the date. No date is invented.
5. **What the funnel measures.** "How much value reaches each stage" can be read more than one way. *Decided:* for each stage, the funnel adds up the value of deals that are at that stage or have gone past it. It includes open deals and deals won in the last 12 months. Lost deals are left out, because the stage they reached isn't reliably known.
6. **Activities shown on a contact's timeline.** An activity logged on a deal also shows on the timeline of the deal's main contact. *Decided:* it shows on the timeline of whoever is the main contact at the time the timeline is viewed. If the main contact changes, the activity moves to the new contact's timeline. If the deal has no main contact, the activity shows only on the deal's timeline.
7. **Stage-change entries are written by the app.** *Decided:* they appear only on the deal's timeline and in the dashboard's recent activity, as the intent says. They can't be edited or deleted on their own, and they're deleted with the deal. Creating a deal doesn't add one.
8. **What "today" means.** *Decided:* today is the date on the computer's own clock, in the computer's time zone. This applies to the close date set on Won or Lost, to late deals, to overdue follow-ups, and to sample data dated relative to today. The backend works it out in one place and gives it to the frontend, so the two never disagree. Timestamps are stored in UTC, so the app can later work out each user's "today" in their own time zone.
9. **Contact status doesn't change by itself.** Winning a deal doesn't turn its main contact into a customer, because the intent doesn't ask for it. A user changes a contact's status by hand.
10. **Board totals and the Won and Lost columns.** The board's overall total value and expected revenue cover open deals only. Each column, including Won and Lost, shows its own count and total value. Expected revenue is shown on the four open columns only.
11. **An activity stays on its record.** When an activity is edited, its type, description, date, follow-up date and done flag can change. The contact or deal it's logged on can't. To move it, delete it and log it again.
12. **Large tables.** With 150 contacts, tables show 25 rows per page. Search and sorting cover every row, not just the page on screen.
13. **Resetting the data while the app is running.** `npm run seed` replaces the data in place, so it works while `npm run dev` is running. The browser shows the new data after a refresh.
14. **Success criterion 8 needs a person, not a test.** Automated tests can't prove that every screen is right by eye. Before the work is called done, there has to be a real pass through the app in a browser (see Verification).

## 1. Requirements

Each requirement has an ID, so tests and the status log can point to it.

### 1.1 Running it

- **R-RUN-1** `npm run dev`, run from the repo root, works on Mac, Linux and Windows. On the first run it installs whatever is missing: npm packages for the root and the frontend, and Python packages through `uv sync`. It then starts the backend and the frontend, prints the address, and opens the browser on the dashboard.
- **R-RUN-2** The backend keeps its data in a SQLite file at `data/accountable.db`.
  - Each time it starts, it applies any database migrations not yet applied, so a newer version of the app can update an existing database without losing data.
  - If the file didn't exist, it fills the new database with sample data.
  - The `data/` folder is ignored by git.
- **R-RUN-3** `npm run seed` applies any pending migrations, then deletes everything and loads fresh sample data, dated relative to the day it runs.
- **R-RUN-4** `npm test` runs the backend, frontend and end-to-end tests, and fails if any test fails. The tests use their own database file, chosen through the `ACCOUNTABLE_DB` environment variable, so running them never touches `data/accountable.db`.
- **R-RUN-5** Once dependencies are installed, nothing is loaded from the internet: no fonts, scripts, images or APIs.
- **R-RUN-6** `docs/STATUS.md` explains how to install Node.js and uv, and lists the three commands.

### 1.2 Records

| Record | Fields (required in bold) | Notes |
|---|---|---|
| Organization | **name**, website, industry, notes | Industry is free text, with suggestions from the values already used |
| Contact | **name**, **status** (lead, qualified, customer), email, phone, job title, organization | Email must look like an email if given |
| Deal | **name**, **stage**, **value** (US$, 0 or more), probability (0–100%), close date, organization, main contact | The main contact can be anyone; they don't have to belong to the deal's organization |
| Activity | **type** (note, call, email), **contact or deal** (exactly one), **description**, **date**, follow-up date, done | Done only matters when there's a follow-up date |

- **R-REC-1** Every record can be created, viewed, edited and deleted. Required fields are checked in the form and again by the backend. The form shows field-level errors in plain words, such as "Enter a name".
- **R-REC-2** Stage probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.
  - A new deal starts with its stage's probability.
  - When a deal changes stage, by drag or in the form, it takes the new stage's probability, unless the same edit sets a probability by hand.
  - A probability set by hand stays until the next change of stage.
- **R-REC-3** When a deal moves to Won or Lost, its close date becomes today. This happens whether the deal is dragged or changed in the form. In the form, the date fills in as soon as Won or Lost is picked, and the user can change it before saving. A deal created at Won or Lost with no close date gets today.
- **R-REC-4** A deal is **late** when its stage is not Won or Lost and its close date is earlier than today. A deal with no close date is never late.
- **R-REC-5** Every change of stage records an entry: "Moved from Proposal to Negotiation", with the date and time.

### 1.3 Deleting

Every delete opens a confirmation that names the record and says what will happen to the records linked to it, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."

- **R-DEL-1** Deleting an organization keeps its contacts and deals, and clears their organization.
- **R-DEL-2** Deleting a contact keeps the deals where it's the main contact and clears their main contact. It deletes the activities logged on the contact.
- **R-DEL-3** Deleting a deal deletes its activities and its stage-change entries.
- **R-DEL-4** Deleting an activity asks first and deletes only that activity.

### 1.4 Tables (Organizations, Contacts, Deals)

- **R-TBL-1** Each table has:
  - a search box,
  - sortable column headings (click once for ascending, again for descending),
  - an "Add" button,
  - Edit and Delete on each row,
  - 25 rows per page, with page controls and a count, such as "Showing 1–25 of 150".
- **R-TBL-2** Search is case-insensitive and matches anywhere in the text. It checks these fields:
  - Organizations: name, industry and website.
  - Contacts: name, email, phone, job title and organization.
  - Deals: name, organization and main contact.
- **R-TBL-3** Clicking a record's name opens its page.
- **R-TBL-4** The Contacts table has status filter chips (All, Lead, Qualified, Customer), and they work together with search.
- **R-TBL-5** Each table has default columns and a default sort:

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, A–Z |
| Contacts | Name, Status, Organization, Job title, Email, Phone | Name, A–Z |
| Deals | Name, Stage, Value, Probability, Close date, Organization, Main contact | Close date, soonest first |

- **R-TBL-6** On the Deals table, a late deal's close date is shown in Raspberry with a "Late" label.

### 1.5 Record pages

- **R-PAGE-1** **Organization page**: the organization's details, its contacts and its deals, with Edit and Delete for the organization. From the page you can add a contact or a deal with this organization already filled in.
- **R-PAGE-2** **Contact page**: the contact's details, a link to their organization, the deals where they're the main contact, and a timeline. You can log an activity from the page.
- **R-PAGE-3** **Deal page**: the deal's details, with stage, value, probability, expected revenue, close date and a Late label if it's late. It links to the organization and the main contact, and has a timeline. You can log an activity from the page.
- **R-PAGE-4** **Timelines** list entries newest first, by date. Entries on the same date are ordered by when they were entered.
  - A contact's timeline shows activities logged on the contact, plus activities logged on deals where the contact is the main contact. Those carry the deal's name as a link.
  - A deal's timeline shows its activities and its stage changes.
  - Each activity entry shows its type icon, description and date, plus its follow-up date and state if it has one: upcoming, due today, overdue or done.
  - Each activity has Edit, Delete and Mark done, or Mark not done.

### 1.6 Pipeline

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
- **R-PIPE-8** Late cards are color-coded, so they can be found at a glance:
  - the whole card is tinted Raspberry,
  - a Late label sits beside the date,
  - the date is shown in Raspberry.

  The tint comes off as soon as the deal stops being late: when it's moved to Won or Lost, or its close date is changed to today or later.
- **R-PIPE-7** Cards can also be moved with the keyboard (dnd-kit keyboard sensor), and the screen reader announces each move.

### 1.7 Dashboard

All figures come from one backend endpoint, so they always match the data. Months are calendar months, and "last 12 months" means the current month and the 11 months before it, counted by close date.

- **R-DASH-1** **Key figures**, shown beside the revenue chart:
  - **Won, last 12 months**, the lead figure: revenue won, and the number of deals won.
  - **Open pipeline**: total value of open deals, and how many there are.
  - **Expected revenue**: the sum of each open deal's value times its probability.
  - **Win rate, last 12 months**: deals won divided by deals won plus deals lost, by count.
  - **Follow-ups due**: follow-ups not yet done that are overdue or due in the next 7 days, and how many of them are overdue.
- **R-DASH-2** **Revenue won** line chart: revenue won per month for the last 12 months.
- **R-DASH-3** **Deals won and lost** bar chart: the number of deals won and lost per month for the last 12 months, as two bars side by side.
- **R-DASH-4** **Sales funnel**: value reaching each stage from New to Won, worked out as in concern 5. Each bar shows its value and its share of the New bar.
- **R-DASH-5** **Follow-ups**: follow-ups not yet done that are overdue or due in the next 7 days. Overdue ones come first, oldest first, then the rest in date order.
  - Each one shows the description, what it's for (the contact or deal, as a link) and the due date. Overdue ones show the number of days in Raspberry.
  - A checkbox marks it done, and it then leaves the list.
  - If the list is empty, it says "No follow-ups due in the next 7 days".
- **R-DASH-6** **Recent activity**: the 10 latest entries, activities and stage changes together, with no entries dated after today. Each one shows a type icon, a short description, the record as a link, and the date.
- **R-DASH-7** The dashboard reflects every change as soon as you go back to it, including a deal won on the board or a follow-up just logged.

### 1.8 Sample data

- **R-SEED-1** About 40 organizations across 6–8 industries, such as software, manufacturing, healthcare, retail, logistics, finance and hospitality.
- **R-SEED-2** About 150 contacts, at every status. Roughly 50% are leads, 20% qualified and 30% customers, and about 10 have no organization.
- **R-SEED-3** About 120 deals at every stage:
  - About 55 are open, spread across the four open stages.
  - About 40 are Won and 25 Lost, with close dates spread over the past 12 months, so every month has some.
  - Open deals have close dates in the next 1–4 months, except about 8 that are late.
  - Values run from US$2,000 to US$150,000.
  - A few deals have a probability set by hand.
- **R-SEED-4** About 400 activities:
  - Each deal has stage-change entries that match its path to its current stage.
  - About 12 follow-ups are overdue, about 10 fall due in the next 7 days, some are further out, and some are done.
- **R-SEED-5** Every date is worked out from today, so the data always looks current. The seed uses a fixed random seed, so the same day always gives the same data, which keeps tests stable. Names, companies and emails are made up, and emails use `example.com` domains.

### 1.9 Quality

- **R-Q-1** There are no errors or warnings in the browser console during normal use.
- **R-Q-2** Every page loads in under 1 second on a laptop with the full sample data.
- **R-Q-3** Text meets WCAG AA contrast. Every control works with the keyboard and has a visible focus ring.
- **R-Q-4** Every request that fails shows a plain message, such as "Couldn't save the deal. Try again." No change is lost silently.

## 2. Design

### 2.1 Architecture

```
browser ──> Vite dev server (5173) ──/api proxy──> FastAPI (8000) ──> SQLite (data/accountable.db)
```

- **Frontend** (`frontend/`): React, TypeScript and Vite. It is a single-page app with client-side routing. Data is fetched and cached with TanStack Query, and every save invalidates the queries it affects, so totals and the dashboard stay correct.
- **Backend** (`backend/`): FastAPI with Pydantic v2 models for requests and responses, and SQLAlchemy Core for all database work.
  - **Modules:** the code is grouped by business area, not by layer. Shared plumbing lives in `backend/core/`. The CRM lives in `backend/crm/`, with one folder per record type, each holding its tables, schemas, service, router and tests. Future areas, such as invoicing, go beside `crm/` without touching it.
  - **Services:** business rules live in each module's service, not in the route handlers:
    - default probabilities,
    - the close date on Won or Lost,
    - stage-change entries,
    - delete rules,
    - card positions.
  - **Migrations:** the database structure is managed with Alembic, starting from the very first table. The app applies pending migrations at start-up and never uses `create_all()` on a real database.
  - **Clock:** `backend/core/clock.py` is the only code that reads the clock.
    - It gives the current UTC time, and "today" in a given time zone. For the MVP, that zone is the computer's.
    - Tests can fix the date with `ACCOUNTABLE_TODAY`.
- **API types:**
  - The frontend's TypeScript types are generated from the backend's OpenAPI schema with `npm run gen:api`, and committed.
  - A backend test fails if the committed schema doesn't match the running app.
  - The frontend type check fails if the code doesn't match the types.
  - Nothing is shared between the two apps by file, so they can later be deployed separately.
- **Dev runner** (`scripts/dev.mjs`): a plain Node script with no dependencies.
  1. It runs `npm install` if `node_modules` is missing or out of date, and runs `uv sync`.
  2. It then starts `uv run uvicorn backend.main:app --port 8000` and `npm run dev -w frontend`.
  3. Output from both is prefixed with their names, and stopping the script stops both.

  It runs the same way on every OS.
- **Seed** (`backend/seed/`): run with `uv run python -m backend.seed`, through `npm run seed`.
  - It takes the database file from `ACCOUNTABLE_DB`, so the end-to-end tests use the same command to reset their own database.
  - The backend calls the same code when it creates a new database.
  - The app has no reset route.

### 2.2 Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data | TanStack Query |
| Tables (sort, filter, paginate) | TanStack Table |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts | Recharts |
| Forms and validation | React Hook Form + Zod |
| Dialogs, menus, selects, tooltips | Radix UI primitives |
| Toasts | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts, bundled | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` |
| Styling | CSS Modules plus a global `tokens.css` of brand tokens |
| Backend | FastAPI, Uvicorn, SQLAlchemy 2 (Core), Pydantic 2, pydantic-settings |
| Database migrations | Alembic, in batch mode so table changes work on SQLite |
| API types and client | openapi-typescript (generates types from the backend's OpenAPI schema) and openapi-fetch (a typed fetch client built on them) |
| Tests | Vitest + Testing Library, pytest + FastAPI TestClient, Playwright Test on Playwright's own Chromium; `npm run test:e2e:chrome` runs them in the installed Google Chrome |

### 2.3 Data model

All tables have `id` (integer primary key), `created_at` and `updated_at`. Foreign keys are switched on for every connection with `PRAGMA foreign_keys = ON`. The delete rules are also enforced inside a transaction in the service layer, so they don't depend on the pragma alone.

Each table is defined in its own module (`backend/crm/<module>/tables.py`) on one shared `MetaData`, which carries a naming convention for constraints so migrations get stable names. The first Alembic migration creates everything below. Every later change to the structure is a new migration, reviewed by hand.

There are two kinds of time:
- **Timestamps** (`created_at`, `updated_at`, `changed_at`) are moments in time.
  - They are stored in UTC as ISO 8601 text with the offset, such as `2026-11-27T03:15:00+00:00`, through a column type that refuses a time with no zone.
  - The frontend shows them in the viewer's local time.
- **Calendar dates** (`close_date`, `occurred_on`, `follow_up_on`) are business days with no time and no zone, stored as `YYYY-MM-DD`. They're compared with "today" from the clock.

```
organizations   name TEXT NOT NULL, website TEXT, industry TEXT, notes TEXT

contacts        name TEXT NOT NULL, email TEXT, phone TEXT, job_title TEXT,
                status TEXT NOT NULL CHECK IN (lead, qualified, customer),
                organization_id → organizations ON DELETE SET NULL

deals           name TEXT NOT NULL,
                stage TEXT NOT NULL CHECK IN (new, qualified, proposal, negotiation, won, lost),
                value_cents INTEGER NOT NULL CHECK >= 0,
                probability INTEGER NOT NULL CHECK 0..100,
                close_date DATE,
                position INTEGER NOT NULL,          -- order within its stage column, 0 = top
                organization_id → organizations ON DELETE SET NULL,
                contact_id      → contacts      ON DELETE SET NULL

activities      type TEXT NOT NULL CHECK IN (note, call, email),
                contact_id → contacts ON DELETE CASCADE,
                deal_id    → deals    ON DELETE CASCADE,
                CHECK exactly one of contact_id, deal_id is set,
                description TEXT NOT NULL, occurred_on DATE NOT NULL,
                follow_up_on DATE, done BOOLEAN NOT NULL DEFAULT false

stage_changes   deal_id → deals ON DELETE CASCADE,
                from_stage TEXT NOT NULL, to_stage TEXT NOT NULL, changed_at DATETIME NOT NULL
```

- Money is stored as whole cents and sent to the frontend as cents. It's shown in whole dollars.
- Indexes are on every foreign key, on `deals(stage, position)` and on `activities(follow_up_on, done)`.

### 2.4 API

All routes are under `/api` and use JSON. Errors come back as `{"detail": "..."}` with a 4xx code. Validation errors list the field names, so the form can show each error next to its field.

| Method and path | Purpose |
|---|---|
| `GET /organizations` | All organizations, with `contact_count`, `open_deal_count`, `open_value_cents` |
| `POST /organizations` | Create |
| `GET /organizations/{id}` | Details plus its contacts and deals |
| `PATCH /organizations/{id}` | Update the fields sent |
| `DELETE /organizations/{id}` | Delete, following R-DEL-1 |
| `GET /contacts` | All contacts, with organization name, `deal_count` and `activity_count` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` on `/contacts` | As above. The detail includes the organization and the contact's deals |
| `GET /contacts/{id}/timeline` | Timeline entries, following R-PAGE-4 |
| `GET /deals` | All deals, with organization and contact names, `is_late` and `activity_count` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` on `/deals` | As above. A stage change through PATCH follows R-REC-2, R-REC-3 and R-REC-5 |
| `POST /deals/{id}/move` | Body `{stage, index}`. Moves a card on the board. In one transaction it updates the stage, probability, close date and positions, and records the stage change. Returns the deals in the affected columns |
| `GET /deals/{id}/timeline` | Activities and stage changes |
| `POST /activities` | Create, with `contact_id` or `deal_id` |
| `PATCH /activities/{id}`, `DELETE /activities/{id}` | Update, mark done, delete |
| `GET /dashboard` | Key figures, the monthly series, the funnel, follow-ups and recent activity, in one response |
| `GET /meta` | Today's date and the time zone used, plus the stages in order, each with its label, default probability and whether it's open or closed. The frontend loads this once and uses it for late checks, default dates and the board's instant updates |

- The frontend fetches the full lists. TanStack Table then searches, sorts and paginates them in the browser, which is instant at this volume.
- **How a deal moves.** `index` is the card's place in the target column after the move. The service:
  1. takes the card out of its old column and closes the gap,
  2. puts it at `index` in the new column,
  3. renumbers that column from 0.

  Every move is made in one transaction. If the stage is the same, only positions change and no stage-change entry is made.

### 2.5 Look and feel

**Brand tokens** live in `frontend/src/styles/tokens.css` as CSS custom properties. The MVP sets light-mode values only, but every color goes through a token, so dark mode can be added later.

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, tables, dialogs |
| `--ink` | `#073B4C` Midnight | Headings and body text |
| `--ink-muted` | `#4F6A73` | Secondary text, labels |
| `--line` | `#E3EAEC` | Row dividers and input outlines inside panels |
| `--nav-active` | `#073B4C` Midnight with white text | The current section in the top bar |
| `--primary` | `#06D6A0` Sea Green, Midnight text | Primary buttons, Won, positive figures |
| `--primary-text` | `#037A5B` | Sea Green when used as text on white |
| `--secondary` | `#FFC145` Marigold, Midnight text | Qualified stage, second chart series |
| `--secondary-text` | `#8A5C00` | Marigold when used as text |
| `--tertiary` | `#F78C6B` Coral, Midnight text | Proposal stage, third series |
| `--tertiary-text` | `#B4441F` | Coral when used as text |
| `--info` | `#118AB2` Cerulean, `#0E7799` behind small white text | New stage, links, information |
| `--alert` | `#EF476F` Raspberry, `#D12A55` behind small white text, `#C21F4B` as text | Late, overdue, delete |
| `--alert-tint` | `#FDE9EE` | Background of a late card and of the Late count above the board |
| `--neutral` | `#8AA1A8` | Lost stage |

The "as text" shades were picked to reach at least 4.5:1 contrast on white. Each was checked. On the late tint, Raspberry text measures 5.0:1, Midnight 10.4:1 and muted text 5.0:1.

**Type:**
- Instrument Sans is used for all headings and body text. The body is 14px and page titles are 28px semibold.
- Instrument Serif is used only for the tagline under the wordmark, "Your customers and sales, in one place", and for empty-state lines.
- JetBrains Mono, with tabular figures, is used for:
  - money,
  - percentages,
  - dates in tables,
  - counts in key figures.

**Shapes:**
- Panels and cards have rounded corners, 12px for panels and 10px for cards, and no outline. A very soft shadow lifts them off the page.
- No panel has a border on one edge, and there is no rule line across the top of the page.
- Gradients are used once at most, as a faint fill under the revenue line.

**Writing and money:**
- Labels are short and plain, such as "Add deal", "Log activity" and "Mark done". There are no exclamation marks.
- Money always shows its currency: `US$48,500`. Large figures in tiles and column headers are shortened, such as `US$1.2M` and `US$48.5K`.

**Stage colors:**

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| Cerulean | Marigold | Coral | Midnight | Sea Green | Slate `#8AA1A8` |

- Outside the board, stages show as a colored dot or pill.
- On the board, each column header is a rounded panel filled with its stage color, never a colored top edge:
  - New, Qualified, Proposal and Won use a 22% tint of the stage color, with Midnight text.
  - Lost uses a 28% tint of slate.
  - Negotiation is solid Midnight with white and Sea Mist text, because a tint of Midnight would read as gray.

**Alerts:**
- Late deals and overdue follow-ups use a Raspberry "Late" or "Overdue" pill with white text, and the date in Raspberry text.
- On the board, a late card is also tinted `--alert-tint` across the whole card (R-PIPE-8).
- Cards are never marked with a colored side border.

### 2.6 Layout and screens

The app is built for laptop and desktop screens from 1280px wide. Below that, it holds its layout and the page scrolls sideways.

The chosen design is in `docs/mockups/final/`, with a screenshot beside each page. It takes the "Focus" mockup's top bar and dashboard and the "Command" mockup's board, and adds the late-card tint. The other three mockups are kept for reference.

```
┌──────────────────────── white top bar, floating ────────────────────────┐
│ Accountable  tagline   (● Dashboard) Organizations Contacts Deals       │
│                        Pipeline                          [+ Add deal]   │
└─────────────────────────────────────────────────────────────────────────┘
  Page title
  ┌──────────────────────── white panel ───────────────────────────────┐
  │                           page content                             │
  └────────────────────────────────────────────────────────────────────┘
                                #F0F4F5 page
```

- **Top bar**:
  - A white rounded panel that floats 16px from the top and sides of the window.
  - It holds the wordmark with the tagline beside it in Instrument Serif, then the five sections in the intent's order, each with a Lucide icon.
  - The current section is a Midnight pill with white text.
  - "Add deal", a Sea Green button, sits at the right.
  - The top bar has no search box. Search lives in each table (R-TBL-2).
- **Routes**:
  - `/` Dashboard
  - `/organizations`, `/organizations/:id`
  - `/contacts`, `/contacts/:id`
  - `/deals`, `/deals/:id`
  - `/pipeline`
  - Any unknown route shows a short "Page not found" with a link home.

**Dashboard:**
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
  - The revenue line is Sea Green on a faint Sea Green fill. Won bars are Sea Green and lost bars are slate.
  - The funnel is a stepped funnel shape. Each band is in its stage color, and the value and "% of New" are shown on the right.
  - Tooltips show exact US$ values.
  - Axes show short month names such as "Dec 25", and money axes are shortened.
  - Every chart has a title and an accessible text summary.

**Tables:**
- A single white panel holds the toolbar, the table and the pagination.
  - The toolbar has the search box on the left, the filter chips (on Contacts), and "Add" as a Sea Green button on the right.
- The table header is sticky, and the sort arrows sit next to the heading text.
- Rows are 48px high. Edit and Delete are icon buttons with tooltips at the end of the row, always visible.
- Empty search results say "No contacts match 'xyz'", with a button to clear the search.

**Record pages:**
- At the top: a breadcrumb such as "Contacts / Ana Ruiz", the name, a status or stage pill, and Edit and Delete buttons.
- Two columns below that:
  - On the left, a details panel, followed by the linked records (contacts or deals) as compact lists.
  - On the right, the timeline, with "Log activity" at the top.
- **Log activity** form, inline in the timeline panel:
  - a type toggle (Note, Call, Email),
  - a description,
  - the date, defaulting to today,
  - an optional follow-up date.

**Pipeline:**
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
- To the right of the page title, three white chips show the open value, open expected revenue and number of open deals. A fourth chip shows the number of late deals, tinted Raspberry with Raspberry text.
- **Columns**:
  - The four open columns share the width equally, each at least 220px wide. Won and Lost are a little narrower, at least 200px.
  - The board fills the window's height. Each column scrolls on its own below its header, and the board scrolls sideways if the window is too narrow.
- **Column header**: a tinted panel (see Stage colors) showing:
  - the stage name with the count in a small pill,
  - the total value at 20px in mono,
  - "10% · expected US$41K" for open stages, or "Closed, 100%" and "Closed, 0%" for Won and Lost.
- **Add deal**: a full-width "+ Add deal" button under each header, on a faint Midnight tint.
- **Cards** are compact white cards, 10px rounded, on the page background:
  - The first line has the deal name on the left, and the value (shortened, such as `US$88K`) and probability on the right.
  - The second line has the organization, cut short with an ellipsis if needed, then the close date and the main contact's initials in a small circle.
  - A late card is tinted Raspberry across the whole card, with a Late pill before the date and the date in Raspberry (R-PIPE-8).
  - While a card is being dragged, it tilts slightly and is raised with a shadow. A dashed placeholder shows where it will land.

**Forms:**
- Forms open in a Radix dialog that is 480px wide, with the label above each field.
- Organization and contact pickers are searchable comboboxes.
- Pressing Enter saves and Esc cancels.
- The save button reads "Save deal", "Save contact" and so on.

**Delete confirmation:**
- A Radix alert dialog shows the consequence text from 1.3.
- The confirm button is Raspberry and says "Delete", and Cancel is focused first.

**Feedback:**
- A toast shows after each save or delete, such as "Deal saved" or "Contact deleted".
- Errors show in a Raspberry toast with the reason.
- While data loads, gray placeholder shapes take the place of the content. Spinners are not used.

### 2.7 Frontend structure

```
frontend/src/
  api/
    openapi.json  the backend's schema, written by `npm run gen:api` (generated, committed)
    schema.d.ts   types generated from it (generated, committed)
    client.ts     openapi-fetch client, plain error messages
    queries.ts    query keys, hooks, and which queries each save invalidates
    meta.ts       loads `GET /meta` once: today, time zone, stages and probabilities
  components/     AppShell, TopBar, DataTable, StagePill, StatusPill, Money, DateText,
                  ConfirmDelete, FormDialog, Timeline, ActivityForm, Combobox
  features/
    dashboard/    KeyFigures, RevenueChart, WonLostChart, Funnel, FollowUps, RecentActivity
    organizations/ list, detail, form
    contacts/     list, detail, form
    deals/        list, detail, form
    pipeline/     Board, Column, Card (dnd-kit), moveCard
  lib/            money and date formatting, isLate, stageStyles (colors per stage)
  styles/         tokens.css, global.css, fonts.ts
```

The backend owns the stages, their order and their probabilities. The frontend gets them from two places:
- the generated types, where the stage is a union type,
- `GET /meta`, for the probabilities and today's date.

It keeps only how each stage looks, in `lib/stageStyles.ts`. That file is typed as `Record<Stage, …>`, so a stage added on the backend fails the type check until it has a color.

### 2.8 Backend structure

```
backend/
  main.py             app factory: mounts each module's router under /api; at start-up
                      applies migrations and seeds a new database
  openapi.py          writes the OpenAPI schema for `npm run gen:api`
  core/               plumbing every module uses, with no business rules
    settings.py       ACCOUNTABLE_DB, ACCOUNTABLE_TODAY (tests only), time zone
    clock.py          now_utc(), today(tz); the only code that reads the clock
    db.py             engine, shared MetaData with naming convention, pragmas, transactions
    types.py          UtcDateTime column type, which refuses times with no zone
    errors.py         error responses, field-level validation errors
    tests/
  crm/                the sales CRM
    router.py         gathers the CRM routers
    stages.py         stages, order, default probabilities, open and closed
    meta.py           GET /api/meta
    organizations/    tables.py  schemas.py  service.py  router.py  tests/
    contacts/         tables.py  schemas.py  service.py  router.py  tests/
    deals/            tables.py (deals, stage_changes)  schemas.py
                      service.py (incl. move)  router.py  tests/
    activities/       tables.py  schemas.py  service.py  router.py  tests/
    timeline.py       builds contact and deal timelines from activities and stage changes
    dashboard/        schemas.py  service.py  router.py  tests/
  seed/               __main__.py (`python -m backend.seed`), build.py, data.py, tests/
  migrations/         Alembic env.py and versions/, starting at 0001_initial.py
alembic.ini           at the repo root, points at backend/migrations
```

**Rules for modules:**
- A module may use `core/` and the public functions of another module's service. It may not reach into another module's tables, except through a foreign key.
- Tests sit next to the code they test. pytest finds them under `backend/`.

## 3. Verification

| Area | Tests |
|---|---|
| Backend (pytest) | Each delete rule (R-DEL-1–3). Default and hand-set probability (R-REC-2). Close date on Won/Lost through move and through PATCH (R-REC-3). Late (R-REC-4). Stage-change entries (R-REC-5). Move and positions, within a column and across columns. Contact timeline including activities on deals. Each dashboard figure against data built by hand. Seed volumes and relative dates. Validation of required fields. Migrations build the same structure as the table definitions. The committed OpenAPI schema matches the app. Timestamps are stored in UTC |
| Frontend (Vitest and type check) | Money and date formatting, `isLate`, stage styles cover every stage, form validation, table search and sort, follow-up grouping. `tsc --noEmit` passes against the generated API types |
| End to end (Playwright, Chromium) | One test per success criterion 1–6:<br>• start the app and land on the dashboard with data<br>• create, search, sort, edit and delete on each table, then reload<br>• filter contacts by status<br>• drag a card across columns and within a column, then reload; check the totals, the Won close date and the deals list<br>• log an activity and a follow-up, then mark it done from the dashboard<br>• check the dashboard figures change after a deal is won<br>Every test fails on any console error |
| By eye (criterion 8) | Someone uses every section and action in Chrome, the way a salesperson would. They check each screen against this spec and the brand, and confirm there are no console errors. The result is recorded in `docs/STATUS.md` |

## 4. Out of scope

As in the intent:
- sign-in, accounts or several users,
- dark mode and phone layouts,
- AI features,
- email, calendar or phone integrations,
- currencies other than US dollars,
- reports beyond the dashboard,
- tags and custom fields,
- changing the pipeline stages,
- import and export.
