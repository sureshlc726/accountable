# Plan: sign-in, search and a user menu

How the change in `intent.md` will be built. The spec (`docs/spec.md` and its area files, mainly `accounts.md`, `search.md`, `platform.md`, `records.md`, `light-and-dark-mode.md`, `sample-data.md` and `quality.md`) already describes the finished product. This plan says which files change, in what order, what could go wrong, and how we'll know it works.

## Files that change

The work is split into parts. Each part could be built by a different agent. **Parts in the same phase never share a file.** A few files change again in a later phase, after the earlier phase has merged; they're listed at the end of this section. Everything under `docs/` belongs to the lead (the agent or person merging the parts), not to any part.

### Phase 1: sign-in and the database

**1A. Platform: dependencies, the database, serving the app, deploying**

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]` and `PyJWT[crypto]` |
| `.npmrc` (new) | `registry=https://registry.npmjs.org/`, so every `npm install` in this repo uses the public npm registry, even on a laptop whose own npm settings point at a company mirror |
| `frontend/package.json`, `package-lock.json` | Add `@supabase/supabase-js` and `@radix-ui/react-dropdown-menu`, installed from the public registry, so every new `resolved` URL starts with `https://registry.npmjs.org/`. Both phases' frontend packages are added here, once, so no later part touches a lockfile |
| `scripts/check.mjs` | A new `registry` check, in `npm run check` and `check:quick` (so CI runs it too): it fails, naming each package, if any `resolved` URL in `package-lock.json` isn't on `https://registry.npmjs.org/`, or any `registry` in `uv.lock` isn't `https://pypi.org/simple` |
| `backend/core/settings.py` | `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `RENDER_EXTERNAL_HOSTNAME` (no `ACCOUNTABLE_` prefix). Reads only the environment, never `.env` |
| `backend/core/db.py` | `make_engine` takes a URL: `ACCOUNTABLE_DB` → SQLite with its pragmas; else `DATABASE_URL` → Postgres through psycopg, `postgres://` and `postgresql://` rewritten, pool of at most 5; else `data/accountable.db`. `is_postgres(engine)` |
| `backend/core/migrate.py` | `upgrade_to_head` reports whether the database was new (no `alembic_version` before it ran), for the start-up seed |
| `backend/migrations/env.py` | From the command line, open the same database the app would |
| `backend/main.py` | Picks the database from settings; allowed hosts add `RENDER_EXTERNAL_HOSTNAME`; mounts `auth.router` open and every other `/api` router behind `current_user` (from 1B); `/health` stays open; seeds a new database once (see Risks); serves `frontend/dist` with `index.html` for client routes and JSON 404s under `/api`; turns off `/docs`, `/redoc` and the public `/openapi.json`. `create_app` takes an optional key source so tests can give it their own public key |
| `backend/seed/__main__.py` | Refuses a Postgres address before it creates an engine, with the message in R-RUN-3 |
| `backend/core/tests/test_db.py`, `backend/core/tests/test_settings.py` (new) | Database choice and settings |
| `backend/tests/test_api_health.py` | Render's host |
| `backend/tests/test_frontend.py` (new) | Serving the built frontend |
| `backend/tests/test_startup_seed.py` (new) | Seeding once |
| `backend/seed/tests/test_refuse_postgres.py` (new) | The seed's refusal |
| `backend/tests/test_migrations.py` | Migrations render as Postgres SQL, and `0002` keeps existing rows |
| `scripts/start.mjs` (new) | `npm start`: reads `.env`, checks the three settings and names a missing one, builds the frontend, runs Uvicorn on 8000 with no `ACCOUNTABLE_DB`, opens the browser |
| `render.yaml` (new) | One free web service: build, start, `/api/health` check, `ACCOUNTABLE_TZ`, the three Supabase settings as `sync: false`, deploy on push to `main` |
| `.env.example` (new) | The three names, empty |

**1B. Sign-in in the backend**

| File | Change |
|---|---|
| `backend/core/auth.py` (new) | `User(id, email, name)`; the name rule (R-AUTH-6); a key source that fetches `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` once, keeps it, and fetches again only for an unknown key id, at most once a minute; `verify(token)` checking signature (ES256 or RS256 only), `exp`, `aud`, `iss`; `current_user` (401, `{"detail": "Sign in to continue"}`); `router` with `GET /config` (open) and `GET /me` |
| `backend/core/deps.py` | `UserDep` |
| `backend/conftest.py` | One EC P-256 signing key per test session; the app gets its public half through the key source, so nothing reaches Supabase; a `token_for(user)` helper; `client` signed in by default as a test person; `anon_client` with no token; a guard that fails any outbound connection |
| `backend/core/tests/test_auth.py` (new) | Token checks and names |
| `backend/tests/test_sign_in_required.py` (new) | Every route refuses without a token |

**1C. Who did what, in the backend**

| File | Change |
|---|---|
| `backend/core/who.py` (new) | `who_columns()` (the four columns of §2.3) and `created_by(user)` / `updated_by(user)` value dicts, so each module adds them the same way |
| `backend/migrations/versions/0002_who_did_what.py` (new) | Adds the four columns to organizations, contacts, deals and activities, empty on existing rows |
| `backend/crm/organizations/` `tables.py`, `schemas.py`, `service.py`, `router.py`, `tests/test_service.py` | Columns; responses carry `created_at`, `created_by_name`, `updated_at`, `updated_by_name`; create and update take the `User` |
| `backend/crm/contacts/` same five files | Same |
| `backend/crm/deals/` same five files, plus `tests/test_move.py` | Same; `move` records the mover on the moved deal only, and locks the columns' rows with `with_for_update()` (Postgres only; SQLite ignores it) |
| `backend/crm/activities/` same five files | Same, including mark done |
| `backend/crm/timeline.py`, `backend/crm/tests/test_timeline.py` | Activity entries carry `created_by_name` |
| `backend/crm/dashboard/schemas.py`, `service.py`, `tests/test_service.py` | Recent activities carry `created_by_name` |
| `backend/crm/tests/factories.py`, `backend/crm/tests/test_deletes.py` | Pass a `User` to the services |
| `backend/seed/build.py`, `backend/seed/tests/test_seed.py` | Every record added by "Sample data" with no id (R-SEED-6); `seed` reusable for the start-up seed in one transaction |
| `backend/tests/test_api.py` | Who-did-what through the API, and the person comes from the token, not the body |
| `frontend/src/api/openapi.json`, `frontend/src/api/schema.d.ts` | Regenerated with `npm run gen:api`, once 1B has merged, so `/config` and `/me` are in it too |

**1D. Sign-in in the frontend**

| File | Change |
|---|---|
| `frontend/src/auth/supabase.ts` (new) | Loads `GET /api/config`, makes one Supabase client (session in localStorage, `detectSessionInUrl: false`) |
| `frontend/src/auth/useSession.ts` (new) | The session, and whether it's known yet; notices a renewal that failed |
| `frontend/src/auth/AuthGate.tsx` (new) | Empty `--page` while loading, `SignInPage` with no session, the app with one |
| `frontend/src/auth/SignInPage.tsx`, `SignInPage.module.css` (new) | The screen and messages of R-AUTH-3 and R-AUTH-4 |
| `frontend/src/auth/signOut.ts` (new) | `signOut({ scope: "local" })`, then clears the query cache |
| `frontend/src/auth/*.test.ts(x)` (new) | One test file per file above |
| `frontend/src/api/client.ts`, `client.test.ts` | The client's `fetch` adds the bearer token; on a 401 it renews once and repeats, then signs out |
| `frontend/src/App.tsx`, `App.test.tsx` | `AuthGate` around `MetaProvider` and the router; `refetchOnWindowFocus: true` (R-AUTH-10); the query client is reachable by `signOut` |
| `frontend/src/test/render.tsx`, `frontend/src/test/setup.ts`, `frontend/src/test/auth.ts` (new) | A test double for the Supabase client; tests render signed in unless they say otherwise |

**1E. Who did what, in the frontend** (starts once 1C has regenerated the API types)

| File | Change |
|---|---|
| `frontend/src/components/Display.tsx`, `Display.test.tsx` | `AddedBy`: "Added by Ana Ruiz on 3 Nov 2026 · Last changed by Ben Ode on 20 Nov 2026", the first part alone when unchanged, no name when none was recorded |
| `frontend/src/features/organizations/OrganizationPage.tsx`, `features/contacts/ContactPage.tsx`, `features/deals/DealPage.tsx`, and their tests | `AddedBy` at the foot of the details panel |
| `frontend/src/components/Timeline.tsx`, `Timeline.test.tsx` | Who logged each activity |
| `frontend/src/features/dashboard/RecentActivity.tsx`, `RecentActivity.test.tsx` | Who logged each activity |
| `frontend/src/test/fixtures.ts`, `frontend/src/api/types.ts` | The new fields in the test records and friendly types |

**1F. The stand-in, the scripts and the end-to-end harness**

| File | Change |
|---|---|
| `scripts/stand-in-auth.mjs` (new) | No dependencies. A `node:crypto` EC key made at start; Supabase's password sign-in, refresh, sign-out, user and JWKS routes; three made-up people (two named, one without a display name), printed at start; a switch that makes refresh fail, for tests |
| `scripts/dev.mjs` | Reads `.env` with `process.loadEnvFile`, stops naming a missing Supabase setting, sets `ACCOUNTABLE_DB`, never passes `DATABASE_URL`; `--local-auth` starts the stand-in and points the backend at it |
| `package.json` (root) | `start` and `dev:local-auth` scripts |
| `e2e/global-setup.ts` | Starts the stand-in on port 5300; never reads `.env` |
| `e2e/servers.ts` | Each backend gets `SUPABASE_URL` pointing at the stand-in |
| `e2e/fixtures.ts`, `e2e/helpers.ts` | Signs in once per worker per person through the sign-in screen and reuses the saved browser state; `signedOut` and `asPerson` options; a second browser context for a second person |
| `e2e/auth.spec.ts` (new) | The phase 1 sign-in tests |
| `e2e/records.spec.ts`, `e2e/timeline.spec.ts`, `e2e/smoke.spec.ts`, `e2e/offline.spec.ts` | Who added and changed a record; who logged an activity; signed-in landing; sign-in only reaches this computer |
| `.claude/agents/ui-check.md` | Start with `npm run dev:local-auth` and sign in as a stand-in person; open the menu and search results; never sign out |

### Phase 2: search

**2A. Search in the backend**

| File | Change |
|---|---|
| `backend/core/fields.py`, `backend/core/tests/test_fields.py` | `contains_pattern(q)`: trims, escapes `\`, `%` and `_`, adds `%` at each end |
| `backend/crm/organizations/service.py`, `contacts/service.py`, `deals/service.py`, and each module's `tests/test_service.py` | `search(conn, q, limit)`: `lower(name) LIKE lower(:pattern) ESCAPE '\'`, starts-with first, then A–Z, with the detail field |
| `backend/crm/search/__init__.py`, `schemas.py`, `service.py`, `router.py`, `tests/test_search.py` (new) | `GET /api/search?q=`, three empty lists below 2 characters |
| `backend/crm/router.py` | Includes the search router |
| `frontend/src/api/openapi.json`, `schema.d.ts` | Regenerated |

**2B. The search box**

| File | Change |
|---|---|
| `frontend/src/features/search/SearchBox.tsx`, `SearchBox.module.css` (new) | cmdk list under the box: groups, icons, highlighted match, stage dot, keyboard, Esc twice, empty and error messages, `--skeleton` rows the first time |
| `frontend/src/features/search/useSearch.ts` (new) | 150ms wait after the last key, keeps the previous results while loading |
| `frontend/src/features/search/useSlashKey.ts` (new) | `/` focuses the box, outside text fields |
| `frontend/src/features/search/*.test.ts(x)` (new) | One per file above |
| `frontend/src/components/TopBar.tsx`, `TopBar.module.css`, `TopBar.test.tsx` | The box on the right; the tagline hidden below 1440px |
| `e2e/search.spec.ts` (new) | The search tests |

### Phase 3: the user menu

**3A. The theme**

| File | Change |
|---|---|
| `frontend/src/lib/theme.ts`, `theme.test.ts` | Choices Light, Dark and System (default) under `accountable.mode`; System listens to `prefers-color-scheme` and stops on Light or Dark; blocked storage means System; `useMode()` keeps returning the mode shown, so the toaster is unchanged; a `useThemeChoice()` hook for the menu |
| `frontend/index.html` | The inline script handles System through `matchMedia` |

**3B. The menu**

| File | Change |
|---|---|
| `frontend/src/lib/initials.ts`, `initials.test.ts` (new) | Initials from a name or email (R-AUTH-6) |
| `frontend/src/features/pipeline/DealCard.tsx`, `DealCard.test.tsx` | Uses `lib/initials.ts` instead of its own code |
| `frontend/src/api/queries.ts`, `queries.test.tsx` | `useMe()` for `GET /api/me` |
| `frontend/src/components/UserMenu.tsx`, `UserMenu.module.css`, `UserMenu.test.tsx` (new) | Radix dropdown: initials button, name and email, Theme radio group, Sign out |
| `frontend/src/components/TopBar.tsx`, `TopBar.module.css`, `TopBar.test.tsx` | `UserMenu` in place of the mode button |
| `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.module.css`, `ThemeToggle.test.tsx` | Deleted |
| `e2e/theme.spec.ts`, `e2e/auth.spec.ts` | Theme through the menu; initials, sign out and the back button |

### Files that change in more than one phase

These are safe because the phases run one after another, but the later part must start from the merged earlier work:

- `backend/crm/{organizations,contacts,deals}/service.py` and their tests: 1C, then 2A.
- `frontend/src/api/openapi.json`, `schema.d.ts`: 1C, then 2A.
- `frontend/src/components/TopBar.tsx`, `.module.css`, `.test.tsx`: 2B, then 3B.
- `e2e/auth.spec.ts`: 1F, then 3B.

### Docs (the lead)

- `docs/STATUS.md`: the "npm registry" note now says the repo's `.npmrc` sets the public registry and the `registry` check catches a mirror URL, instead of asking people to fix the lockfile by hand; setting up Supabase (asymmetric JWT signing keys, the session pooler string), the settings in `.env`, adding a person with a `display_name`, `npm start`, deploying to Render, `npm run dev:local-auth`; progress; the by-eye result.
- `docs/spec.md` and `docs/specs/*.md`: already describe the change. Updated only where the build differs, for example the new `backend/core/who.py` in the backend structure (§2.8 in `platform.md`) and the seeding rule (Risks).
- `README.md`, if it describes running the app.

## Order of work

Each phase ends with everything merged and `npm run check` passing before the next one starts.

### Phase 1: sign-in and the database

1. **Contracts first (lead).** Fix the interfaces the parts share, in this plan's terms, before anyone starts: `backend.core.auth` exports `User`, `current_user`, `router` and a key-source type `create_app` accepts; `backend.core.who` exports `who_columns`, `created_by`, `updated_by`; the field names on the wire are the spec's (`created_by_name`, `updated_by_name`, `/config`, `/me`).
2. **1A, 1B and 1F in parallel.** 1A lands `.npmrc`, the `registry` check and its dependency changes first, as its own commit, so the others install the same packages from the public registries. Before committing, `npm run check:quick` shows the `registry` check passing on the new lockfiles. 1B's `conftest.py` must merge together with 1A's `main.py` change, because that is when every route starts asking for a token: the signed-in `client` fixture keeps the existing tests passing. 1F builds the stand-in and scripts; its end-to-end tests can't run until 1D is in.
3. **1C and 1D in parallel.** 1C needs 1B's `User` and fixtures. It ends by running `npm run gen:api`. 1D needs only `/config` and doesn't wait for the generated types.
4. **1E**, once 1C's generated types are merged, because they make the new fields required in `test/fixtures.ts`.
5. **Lead:** merge, run `npm run check` (with the e2e tests now signing in through the stand-in), update `docs/STATUS.md`. Ask the user to fill in `.env` (agents can't edit it), then try `npm run dev` against Supabase, and `npm start` against Supabase's Postgres for the first time.

### Phase 2: search

1. **2A and 2B in parallel.** The response shape is fixed by `search.md`, so 2B builds against mocked responses while 2A builds the endpoint. 2B's type check waits for 2A's regenerated types before it merges.
2. **Lead:** merge, `npm run check`, `docs/STATUS.md`.

### Phase 3: the user menu

1. **3A and 3B in parallel**, against the agreed `useThemeChoice()` hook. 3B removes `ThemeToggle` in the same commit as the top-bar change, so the build never breaks.
2. **Lead:** merge, `npm run check`, run ui-check against `npm run dev:local-auth`, then ask the person to do the by-eye pass (`quality.md` §3) against real Supabase, with a second person signed in elsewhere, and with `npm start`. Record it in `docs/STATUS.md`. Then Deploy: the reviewer subagent, review fixes, `docs/IMPROVE.md`, merge, and the first deploy to Render.

## Risks

1. **Postgres is never run by the tests.** CI and `npm run check` only use SQLite, so a migration or query that only fails on Postgres would get through. `0001_initial.py` has never run on Postgres. Mitigation: only SQLAlchemy Core types that behave the same on both; a unit test renders every migration as Postgres SQL in Alembic's offline mode, with no connection; `npm start` against Supabase at the end of phase 1, before search is built on top; the by-eye pass at the end.
2. **"Seed once" is ambiguous.** Counting records would seed again after someone deletes everything. The plan: seed only when the migrations started from an empty database (no `alembic_version`) and the four tables are empty, in the same transaction as the load. This matches R-RUN-2's "never again, even if every record is deleted". The lead checks the spec says the same, and fixes it in the same change if not.
3. **Supabase's signing keys.** Older projects sign tokens with a shared secret (HS256), which has no public key, so every request would be refused. Mitigation: the backend accepts only ES256 and RS256 and logs why it refused a token; `docs/STATUS.md` says to turn on asymmetric signing keys in Supabase.
4. **The connection to Supabase from Render.** Render can't reach Supabase's direct address, and the transaction pooler breaks psycopg's prepared statements. Mitigation: the session pooler string, as R-RUN-12 says, and a pool of at most 5 for the free plan.
5. **Turning on sign-in breaks every existing test at once.** Every backend API test, every frontend page test and every e2e test would get a 401 or the sign-in screen. Mitigation: the signed-in `client` fixture, the signed-in render helper and the e2e fixture land in the same step as the check itself.
6. **The e2e tests fail on any console warning or outside request.** supabase-js can warn about several clients sharing storage, and could try to reach the real Supabase. Mitigation: one client per page; `SUPABASE_URL` points at the stand-in on this computer; `detectSessionInUrl` off.
7. **The stand-in drifts from Supabase.** The tests could pass against a stand-in that answers differently. Mitigation: the backend checks the stand-in's tokens with the same code as Supabase's; the stand-in copies Supabase's response and error shapes for just the routes used; the by-eye pass signs in against the real Supabase.
8. **Unit test speed** (R-Q-5). Making RSA keys is slow. Mitigation: one EC P-256 key per test session, and JWKS from memory.
9. **Refetching on window focus.** Turning it on (R-AUTH-10) means data can arrive while a dialog is open or a card is being dragged. Mitigation: check that forms don't reset when their record refetches; the board already skips new data during a drag (a known issue in `docs/STATUS.md`).
10. **The top bar at 1280px.** Search, Add deal and the initials have to fit on one line. Mitigation: the tagline hides below 1440px; the by-eye pass checks 1280px.
11. **Secrets.** `.env` is ignored by git and the agents can't edit it; `render.yaml` has `sync: false` for the three settings; gitleaks runs in the hook and CI. The publishable key is public by design, but stays in `.env` anyway.
12. **Parallel parts stepping on each other.** The generated API files, `test/fixtures.ts` and the lockfiles are the hot spots. Mitigation: each has one owner per phase, all new packages are added once in 1A, and the order above says who waits for whom.
13. **A company npm mirror leaks into the lockfile.** On this laptop, npm's own settings point at a company mirror (JFrog). An `npm install` that adds packages would then write the mirror's address into `package-lock.json`, and a clone without access to that mirror, such as CI or Render, couldn't install. Mitigation: the repo's own `.npmrc` sets the public registry, which takes precedence over the user's settings for installs in this repo, and the `registry` check fails on any mirror URL in either lockfile. If the company network blocks the public registry, 1A stops and asks the user rather than falling back to the mirror.

### New dependencies, and why

The intent allows none without a case. Each one replaces code that would be risky to write by hand:

- **`psycopg[binary]`**: SQLAlchemy needs a driver to reach Postgres at all. psycopg 3 is the one SQLAlchemy 2 recommends, and the binary wheels need no compiler on Render or any laptop.
- **`PyJWT[crypto]`**: checking an ES256 or RS256 signature needs real cryptography, and checking tokens by hand is an easy place for a security bug. It also reads Supabase's key set, and its `cryptography` extra lets the tests make their own keys.
- **`@supabase/supabase-js`**: signing in, storing the session and renewing tokens before they expire is what Supabase's own client does. The spec names it, and only its Auth client is used.
- **`@radix-ui/react-dropdown-menu`**: the menu needs arrow keys, radio items, Esc returning focus and screen-reader roles. The app already uses Radix for dialogs, popovers and tooltips.

No new dependency for serving the frontend (Starlette's `StaticFiles`), the stand-in (Node's own `http` and `crypto`) or search (cmdk is already used).

## Proof

`npm run check` passes at the end of each phase. Below, each test says which requirement or success criterion it proves. Every unit test runs in under a second.

### Unit tests: backend (pytest)

| File | What it proves |
|---|---|
| `backend/core/tests/test_auth.py` | A good token gives a `User`. A missing, malformed, wrongly signed, expired, wrong-audience, wrong-issuer, HS256 or `none` token is refused. An unknown key id fetches the keys again, at most once a minute. The keys are fetched once and kept. The name is the display name, or the email when it's missing or blank (R-AUTH-5, R-AUTH-6) |
| `backend/tests/test_sign_in_required.py` | Every route under `/api`, found by walking the app's routes, answers 401 with `{"detail": "Sign in to continue"}` without a token; `/health` and `/config` answer without one; `/config` returns the URL and publishable key; `/me` returns `{id, email, name}` (R-AUTH-5, success criterion 2) |
| `backend/tests/test_api.py` | Creating a record with someone else's name in the body still records the person in the token (R-AUTH-5) |
| `backend/crm/*/tests/test_service.py`, `backend/crm/deals/tests/test_move.py` | For each record type: adding sets both "added by" and "last changed by"; a later save changes only "last changed by"; moving a deal records the mover on that deal and not on the others in its columns; marking a follow-up done counts as a change (R-AUTH-9, success criterion 3) |
| `backend/crm/tests/test_timeline.py`, `backend/crm/dashboard/tests/test_service.py` | Timeline entries and recent activities carry who logged them (R-AUTH-9, R-DASH-6) |
| `backend/seed/tests/test_seed.py` | Every sample record is added by "Sample data" with no id (R-SEED-6); volumes and dates as before |
| `backend/seed/tests/test_refuse_postgres.py` | Given a Postgres address, the seed stops with R-RUN-3's message before making an engine |
| `backend/tests/test_startup_seed.py` | A new database is seeded on start-up; after every record is deleted and the app restarts, it isn't seeded again; a database from before this change gets its migration but no sample data (R-RUN-2) |
| `backend/tests/test_migrations.py` | Migrations still build the same structure as the tables; `0002` leaves existing rows with empty who-columns; every migration renders as Postgres SQL with no connection (Risk 1) |
| `backend/core/tests/test_db.py`, `test_settings.py` | The database comes from `ACCOUNTABLE_DB`, then `DATABASE_URL`, then the default, with `postgres://` rewritten and a pool of 5, without connecting; settings never come from `.env` (R-RUN-4, success criterion 1) |
| `backend/tests/test_api_health.py` | Only known hosts are answered, including Render's when it's set (R-RUN-7) |
| `backend/tests/test_frontend.py` | With a built `index.html`, `/` and `/deals/3` get it, files are served, `/api/nope` gets a JSON 404, and `/docs` isn't FastAPI's page (R-RUN-13, R-RUN-14) |
| `backend/core/tests/test_fields.py` | `contains_pattern` trims, escapes `%`, `_` and `\` |
| `backend/crm/search/tests/test_search.py` and each module's `search` test | Part of a name in any case finds organizations, contacts and deals; `%` and `_` match themselves; names that start with the search come first, then A–Z; at most 5 per group; under 2 characters gives three empty lists; each match carries its detail (R-SRCH-2, R-SRCH-3, success criterion 4) |
| `backend/conftest.py` guard | Any test that tries to open a connection off this computer fails, so the suite never reaches Supabase (success criterion 1) |

### The registry check (`scripts/check.mjs`)

`npm run check` and `npm run check:quick`, so CI too, fail if any package in `package-lock.json` resolves anywhere but `https://registry.npmjs.org/`, or any package in `uv.lock` comes from anywhere but `https://pypi.org/simple` (Risk 13). At the end of 1A, the lead also confirms the lockfile diff adds only `registry.npmjs.org` URLs.

### Unit tests: frontend (Vitest and type check)

| File | What it proves |
|---|---|
| `auth/AuthGate.test.tsx` | Empty page while the session loads; the sign-in screen on every route, including an unknown one, with the address kept; the requested page after signing in; "Your session ended. Sign in again" when renewal fails (R-AUTH-1, R-AUTH-4) |
| `auth/SignInPage.test.tsx` | Email focused first; each message in R-AUTH-3 (empty fields, wrong password, too many tries, no connection), announced as alerts; "Signing in…" and no second press; Enter signs in |
| `auth/supabase.test.ts` | One client, made from `/api/config`, holding only the publishable key |
| `auth/signOut.test.ts` | Local sign-out and an empty query cache (R-AUTH-8) |
| `api/client.test.ts` | The token goes on every request; a 401 renews once and repeats; a second 401 signs out (R-AUTH-4) |
| `components/Display.test.tsx`, the three record page tests | "Added by … · Last changed by …", the first part alone when unchanged, no name for an old record (R-AUTH-9) |
| `components/Timeline.test.tsx`, `features/dashboard/RecentActivity.test.tsx` | Who logged each activity (R-AUTH-9) |
| `features/search/SearchBox.test.tsx`, `useSearch.test.ts`, `useSlashKey.test.ts` | `/` focuses the box, but not from inside a text field; nothing is asked under 2 characters; one request 150ms after the last key; groups in order, empty ones left out, matched part in bold; arrows and Enter, or a click, open the record and clear the box; Esc closes, a second Esc clears; the no-match and failure messages; skeletons the first time, previous results kept after (R-SRCH-1–5) |
| `components/TopBar.test.tsx` | The search box and the initials button are in the bar; there's no mode button (R-SRCH-1, R-AUTH-7) |
| `lib/theme.test.ts` | Each choice applies and is saved; System follows a mocked `matchMedia` and its change events, and Light or Dark stop listening; a missing, unknown or blocked value means System; a saved `light` or `dark` from before still works (R-MODE-1, R-MODE-3, R-MODE-6, success criterion 5) |
| `lib/initials.test.ts` | "Ana Ruiz" → "AR", one word → one letter, three words → first and last, an email → its first letter (R-AUTH-6) |
| `components/UserMenu.test.tsx` | The aria-label with the name; name and email from `/me`, the email alone when there's no name; the check on the theme in use; picking a theme keeps the menu open; arrows, Enter and Esc with focus back on the button; Sign out signs out (R-AUTH-7, R-AUTH-8) |
| `features/pipeline/DealCard.test.tsx` | Contact initials unchanged after moving to `lib/initials.ts` |
| `api/queries.test.tsx` | `useMe` loads `/api/me` |
| `styles/tokens.test.ts`, `contrast.test.ts` (existing) | The new CSS uses only tokens, and its text pairs reach their contrast in both modes (R-Q-3) |
| `tsc --noEmit` | The frontend matches the regenerated API types |

### End-to-end tests (Playwright, Chromium, signed in through the stand-in)

| File | What it proves |
|---|---|
| `e2e/auth.spec.ts` | Phase 1: signed out, every section and an unknown route show the sign-in screen and the API answers 401; empty fields and a wrong password show their messages; signing in shows the page that was asked for; a reload stays signed in. Phase 3: the person's initials are in the top bar; signing out shows the sign-in screen, and the back button doesn't bring the data back; another browser signed in as the same person stays signed in (success criterion 2) |
| `e2e/records.spec.ts` | A record added shows "Added by" the person; after a second person, in a second browser, changes it, it shows "Last changed by" them; a person with no display name shows as their email; a sample record shows "Added by Sample data" (success criterion 3) |
| `e2e/timeline.spec.ts` | A logged activity shows who logged it, on the timeline and in recent activity |
| `e2e/search.spec.ts` | Searching part of a name in another case finds an organization, a contact and a deal, and opens each one; `/` focuses the box; no matches shows the message (success criterion 4) |
| `e2e/theme.spec.ts` | With nothing saved, the app follows Playwright's light and dark color schemes and switches when the scheme changes; the menu is on every section and Dark switches to dark mode; dark stays after a reload and after signing out; Light is remembered; a saved dark mode applies before the app's code runs; changing the theme keeps the table's search, page and rows; the menu, search results, dialogs, toasts and chart grid lines follow the mode; with storage blocked, the app follows the device and the menu still works (success criterion 5) |
| `e2e/smoke.spec.ts`, `tables.spec.ts`, `pipeline.spec.ts`, `dashboard.spec.ts`, `seed.spec.ts` (existing) | Everything works as before once signed in (success criterion 2) |
| `e2e/offline.spec.ts` | Nothing is fetched from the internet; sign-in only goes to the stand-in on this computer (R-RUN-5) |

Every e2e test fails on any console error or warning and on any request that leaves the computer.

### What the tests can't prove

- **Success criterion 1, "with or without the settings in `.env`"**: the tests never read `.env` and refuse outside connections, but the lead asks the user to run `npm run check` once with `.env` filled in and once without it, since agents can't touch the file.
- **Success criterion 6, Postgres and real Supabase**: the by-eye pass (`quality.md` §3) runs `npm run dev` and `npm start` signed in against Supabase, with a second person signed in elsewhere, and checks the top bar at 1280px in both modes. Its result goes in `docs/STATUS.md` before the merge. The first deploy to Render is checked the same way at its onrender.com address.
