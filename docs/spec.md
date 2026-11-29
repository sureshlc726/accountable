# Spec: Accountable

This spec describes Accountable as it stands today: what it does, and how it's built. It's the source of truth for the product. A change starts from an intent in `docs/changes/<branch name>/`, and when the change is done, this spec is updated so it still describes the whole product.

This file is the short summary of the whole product, with an index. The detail lives in one file per product area in `docs/specs/`. Read this file first, then the area files you need.

The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## The product

### The problem it solves

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, with key figures, charts, a sales funnel, follow-ups due and recent activity.
- **Organizations**: the companies we do business with, each with its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.

### Who uses it

- One salesperson, on their own computer, every day. The rest of the sales team joins later.
- No other systems are involved.

### Constraints

- It runs locally, with one command that works on Mac, Linux and Windows. Node.js and uv are installed once, following the steps in `docs/STATUS.md`. After that, the command installs anything missing and starts everything.
- It needs the internet only to install dependencies. Using it needs none.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One command resets the data to fresh sample data.
- It opens in light mode, and has a dark mode one click away in the top bar. It's built for laptop and desktop screens.

## Index

Each requirement has an ID, so tests and the status log can point to it. Every requirement lives in exactly one area file.

The spec keeps its section numbers: §1 is the requirements, §2 the design and §3 the verification. Each area file marks the sections it holds in its headings, such as "Data model (§2.3)", so a reference such as "spec §2.5" leads to the right file. A section shared by several areas, such as §2.3 Data model, has its common part in `records.md` and the rest in each area's file.

| Area file | What it covers | Requirements | Sections |
|---|---|---|---|
| `docs/specs/platform.md` | Running it, the checks, hooks, CI and subagents; the architecture, libraries and the frontend and backend structure | R-RUN-1–11 | §1.1, §2.1, §2.2, §2.7, §2.8 |
| `docs/specs/records.md` | Rules shared by every record type: saving and validation, today, the delete confirmation, tables, the database conventions, the API's conventions, `/health` and `/meta`, and the table, record page and form screens | R-REC-1, R-REC-6, R-TBL-1–3, R-TBL-5, R-TBL-7 | §1.2–1.4, §2.3, §2.4, §2.6 |
| `docs/specs/organizations.md` | The organization record, its delete rule, page and routes | R-DEL-1, R-PAGE-1 | §1.2, §1.3, §1.5, §2.3, §2.4 |
| `docs/specs/contacts.md` | The contact record and status, its delete rule, status filter, page and routes | R-REC-8, R-DEL-2, R-TBL-4, R-PAGE-2 | §1.2–1.5, §2.3, §2.4 |
| `docs/specs/deals.md` | The deal record, stages and probabilities, close dates, late deals, stage-change entries, its delete rule, page, Late label in the table, routes, how a deal moves and the stages in the frontend | R-REC-2–5, R-DEL-3, R-TBL-6, R-PAGE-3 | §1.2–1.5, §2.3, §2.4, §2.7 |
| `docs/specs/activities.md` | Activities, follow-ups and timelines, and logging an activity | R-REC-7, R-DEL-4, R-PAGE-4 | §1.2, §1.3, §1.5, §2.3, §2.4, §2.6 |
| `docs/specs/pipeline.md` | The board | R-PIPE-1–8 | §1.6, §2.6 |
| `docs/specs/dashboard.md` | The dashboard, its figures, charts, follow-ups and recent activity | R-DASH-1–7 | §1.7, §2.4, §2.6 |
| `docs/specs/sample-data.md` | The sample data and the seed | R-SEED-1–5 | §1.8, §2.1 |
| `docs/specs/look-and-feel.md` | Brand tokens, contrast, type, shapes, writing, stage colors and alerts; the layout, top bar, routes and feedback | | §2.5, §2.6 |
| `docs/specs/light-and-dark-mode.md` | Light and dark mode, and how the mode works | R-MODE-1–6 | §1.10, §2.7 |
| `docs/specs/quality.md` | The quality bar, the tests, the end-to-end set-up and the by-eye pass | R-Q-1–4 | §1.9, §3 |

## 4. Not in the product yet

- sign-in, accounts or several users sharing the same data, and a record of who did what,
- access from beyond the computer it runs on,
- following the device's own dark mode setting,
- remembering the mode across browsers,
- phone layouts,
- AI features,
- email, calendar or phone integrations,
- currencies other than US dollars,
- reports beyond the dashboard,
- tags and custom fields,
- changing the pipeline stages,
- import and export.
