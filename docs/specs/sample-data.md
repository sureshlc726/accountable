# Spec: Sample data

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements (§1.8)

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
  - Entries dated today fall before the current hour, so anything the user does after seeding shows above them in recent activity.
- **R-SEED-5** Every date is worked out from today, so the data always looks current. The seed uses a fixed random seed, so the same day always gives the same data, which keeps tests stable. Names, companies and emails are made up, and emails use `example.com` domains. Names use only the letters A–Z, so search gives the same results on SQLite and Postgres (R-SRCH-2).
  - On Supabase the sample data is loaded once, the first time the app starts against the empty database (R-RUN-2), so its dates are worked out from that day and don't move after that.
- **R-SEED-6** Every record in the sample data is added by "Sample data", with no user id (R-AUTH-9).

## Design

### Seed (§2.1)

- **Seed** (`backend/seed/`): run with `uv run python -m backend.seed`, through `npm run seed` (`scripts/seed.mjs`).
  - It takes the database file from `ACCOUNTABLE_DB`, so the end-to-end tests use the same command to reset their own databases.
  - It refuses a Postgres database before it opens a transaction (R-RUN-3). `scripts/seed.mjs` doesn't read `.env`, so it never sees `DATABASE_URL`, and the seed checks the database it's given as well.
  - The backend calls the same loading code when it starts against a new database, SQLite or Postgres. A database is new when no migration had ever run on it (it had no `alembic_version` table) before start-up. The backend then checks that it has no organizations, contacts, deals or activities, and loads the data, in one transaction. A database that has been migrated before is never seeded at start-up, even if every record has been deleted, and a database from before sign-in was added gets its migration but no sample data.
  - The app has no reset route, and nothing used only by tests ships inside it.
