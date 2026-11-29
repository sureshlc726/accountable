# Spec: Accountable

This spec describes Accountable as it stands today: what it does, and how it's built. It's the source of truth for the product. A change starts from an intent in `docs/changes/<branch name>/`, and when the change is done, this spec is updated so it still describes the whole product.

This file is the short summary of the whole product, with an index. The detail lives in one file per product area in `docs/specs/`. Read this file first, then the area files you need.

The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## The product

### The problem it solves

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it and who last changed it. A search box in the top bar finds any organization, contact or deal, and a menu under your initials holds the theme and signing out.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, with key figures, charts, a sales funnel, follow-ups due and recent activity.
- **Organizations**: the companies we do business with, each with its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.

### Who uses it

- A small sales team, every day, each person signed in with their own email and password. Everyone can do everything.
- People are added by whoever runs the team's Supabase project, in Supabase's dashboard. There's no sign-up page.
- Supabase provides the sign-in and the team's database. No other systems are involved.

### Constraints

- The team's Accountable runs on Render's free plan as one web service, with its data in Postgres on Supabase.
- For development it runs locally, with one command that works on Mac, Linux and Windows, keeping its data in a local SQLite file and signing in against Supabase. Node.js and uv are installed once, following the steps in `docs/STATUS.md`. After that, the command installs anything missing and starts everything. Another command runs the built app on this computer the way Render runs it.
- It needs an internet connection, for Supabase. The tests don't: they never reach Supabase and need no secrets.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One command resets the local data to fresh sample data. It refuses to touch the team's Postgres database.
- The team shares one time zone for "today".
- The theme is Light, Dark or System, chosen in the menu, and System follows the device. It's built for laptop and desktop screens.

## Index

Each requirement has an ID, so tests and the status log can point to it. Every requirement lives in exactly one area file.

The spec keeps its section numbers: §1 is the requirements, §2 the design and §3 the verification. Each area file marks the sections it holds in its headings, such as "Data model (§2.3)", so a reference such as "spec §2.5" leads to the right file. A section shared by several areas, such as §2.3 Data model, has its common part in `records.md` and the rest in each area's file.

| Area file | What it covers | Requirements | Sections |
|---|---|---|---|
| `docs/specs/platform.md` | Running it in development and as the built app, the settings in `.env`, deploying to Render, the stand-in for Supabase Auth, the checks, hooks, CI and subagents; the architecture, the choice of database, libraries and the frontend and backend structure | R-RUN-1–15 | §1.1, §2.1, §2.2, §2.7, §2.8 |
| `docs/specs/records.md` | Rules shared by every record type: saving and validation, today and the team's time zone, the delete confirmation, tables, the database conventions on SQLite and Postgres, the API's conventions and sign-in rule, `/health` and `/meta`, and the table, record page and form screens | R-REC-1, R-REC-6, R-TBL-1–3, R-TBL-5, R-TBL-7 | §1.2–1.4, §2.3, §2.4, §2.6 |
| `docs/specs/organizations.md` | The organization record, its delete rule, page and routes | R-DEL-1, R-PAGE-1 | §1.2, §1.3, §1.5, §2.3, §2.4 |
| `docs/specs/contacts.md` | The contact record and status, its delete rule, status filter, page and routes | R-REC-8, R-DEL-2, R-TBL-4, R-PAGE-2 | §1.2–1.5, §2.3, §2.4 |
| `docs/specs/deals.md` | The deal record, stages and probabilities, close dates, late deals, stage-change entries, its delete rule, page, Late label in the table, routes, how a deal moves and the stages in the frontend | R-REC-2–5, R-DEL-3, R-TBL-6, R-PAGE-3 | §1.2–1.5, §2.3, §2.4, §2.7 |
| `docs/specs/activities.md` | Activities, follow-ups and timelines, and logging an activity | R-REC-7, R-DEL-4, R-PAGE-4 | §1.2, §1.3, §1.5, §2.3, §2.4, §2.6 |
| `docs/specs/pipeline.md` | The board | R-PIPE-1–8 | §1.6, §2.6 |
| `docs/specs/dashboard.md` | The dashboard, its figures, charts, follow-ups and recent activity | R-DASH-1–7 | §1.7, §2.4, §2.6 |
| `docs/specs/sample-data.md` | The sample data, the seed, and loading it once into an empty Postgres database | R-SEED-1–6 | §1.8, §2.1 |
| `docs/specs/look-and-feel.md` | Brand tokens, contrast, type, shapes, writing, stage colors and alerts; the layout, top bar, routes and feedback | | §2.5, §2.6 |
| `docs/specs/light-and-dark-mode.md` | Light, Dark and System, and how the theme works | R-MODE-1–6 | §1.10, §2.7 |
| `docs/specs/accounts.md` | Signing in and out, the sign-in screen, checking tokens, how people are named, the menu under your initials, and who added and last changed each record | R-AUTH-1–10 | §1.11, §2.1, §2.3, §2.4, §2.6, §2.7 |
| `docs/specs/search.md` | The search box in the top bar and `/search` | R-SRCH-1–5 | §1.12, §2.4, §2.6 |
| `docs/specs/quality.md` | The quality bar, test speed, the tests, the end-to-end set-up and the by-eye pass | R-Q-1–5 | §1.9, §3 |

## 4. Not in the product yet

- roles and permissions: everyone can do everything,
- a sign-up page, password reset, signing in with Google or with magic links,
- managing people or changing your own name inside the app,
- copying the data in a local SQLite file to Supabase,
- seeing other people's changes live, without coming back to the page or the window,
- recording who moved a deal from one stage to another,
- a "today" in each person's own time zone,
- remembering the theme across browsers, or per person,
- phone layouts,
- AI features,
- email, calendar or phone integrations,
- currencies other than US dollars,
- reports beyond the dashboard,
- tags and custom fields,
- changing the pipeline stages,
- import and export.
