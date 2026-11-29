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
- **R-SEED-5** Every date is worked out from today, so the data always looks current. The seed uses a fixed random seed, so the same day always gives the same data, which keeps tests stable. Names, companies and emails are made up, and emails use `example.com` domains.

## Design

### Seed (§2.1)

- **Seed** (`backend/seed/`): run with `uv run python -m backend.seed`, through `npm run seed` (`scripts/seed.mjs`).
  - It takes the database file from `ACCOUNTABLE_DB`, so the end-to-end tests use the same command to reset their own databases.
  - The backend calls the same code when it creates a new database.
  - The app has no reset route, and nothing used only by tests ships inside it.
