# Spec: Sign-in and people

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

How people sign in, how the app names them, the menu under their initials, and the record of who added and who last changed each record. The theme choices in the menu are in `docs/specs/light-and-dark-mode.md`.

## Requirements (§1.11)

### Signing in

- **R-AUTH-1** Signed out, every page shows the sign-in screen in place of the page, including "Page not found". The address stays as it was, so after signing in the person sees the page they asked for.
- **R-AUTH-2** People sign in with an email and a password, through Supabase Auth.
  - There's no sign-up page, no password reset and no other way to sign in.
  - People are added in Supabase's dashboard, each with a display name in their user metadata, under the key `display_name`.
  - The app keeps no table of users. Everything it knows about a person comes from their sign-in.
- **R-AUTH-3** The sign-in form checks its fields and says plainly what went wrong:
  - an empty field: "Enter your email" or "Enter your password",
  - a wrong email or password: "That email and password don't match",
  - too many tries: "Too many tries. Wait a minute and try again",
  - no connection to Supabase: "Couldn't reach the sign-in service. Check your connection and try again".
- **R-AUTH-4** Signing in lasts in this browser until the person signs out. The session is renewed in the background, so nobody is signed out while working. If it can't be renewed, the sign-in screen shows with "Your session ended. Sign in again", and the page comes back after signing in.
- **R-AUTH-5** Every API route refuses a request without a valid sign-in token, with a 401 and `{"detail": "Sign in to continue"}`. The only routes open without one are `GET /api/health` and `GET /api/config`.
  - The backend checks the token on every request: its signature, its expiry, its audience and its issuer.
  - The person making a request comes from the token alone, never from the request's body, query or other headers.

### People

- **R-AUTH-6** The app shows a person by their display name. With no display name, or a blank one, it shows their email.
  - Their initials come from that name: the first letter of the first word and of the last word, in capitals, such as "AR" for "Ana Ruiz". A one-word name gives one letter. An email gives its first letter.
  - The backend works out the name in one place, from the token, and the frontend shows what the backend gives it.
  - A name is recorded on a record when it's saved. If someone's display name changes in Supabase, the records they saved before keep the old name.

### The menu

- **R-AUTH-7** A round button with the person's initials sits at the right end of the top bar, on every page. It opens a menu with:
  - their name, with their email below it,
  - **Theme**: Light, Dark or System, with a check beside the one in use (R-MODE-2),
  - **Sign out**.
- **R-AUTH-8** Signing out ends the session in this browser, clears every piece of data the app has fetched, and shows the sign-in screen. Other browsers where the person is signed in stay signed in.

### Who did what

- **R-AUTH-9** Each organization, contact, deal and activity records who added it and when, and who last changed it and when.
  - Adding a record sets both to the person adding it. Any later save sets who last changed it, including moving a deal on the board, marking a follow-up done and editing an activity. Moving one deal on the board doesn't count as a change to the other deals in its columns.
  - Record pages show both at the foot of the details panel: "Added by Ana Ruiz on 3 Nov 2026 · Last changed by Ben Ode on 20 Nov 2026". When nobody has changed it since it was added, only the first part shows.
  - Each activity in a timeline and in the dashboard's recent activity shows who logged it, as "by Ana Ruiz": after the type and day in a timeline ("Call · Today · by Ana Ruiz"), and on a line of its own in recent activity. Nothing shows when nobody was recorded.
  - The sample data is added by "Sample data". A record with nobody recorded, such as one made in the local database before this was added, shows "Added on 3 Nov 2026" with no name.
- **R-AUTH-10** Everyone who signs in sees and changes the same organizations, contacts, deals and activities, and everyone can do everything. Changes made by someone else show the next time the app fetches the data: on opening a page, or on coming back to the browser window. When two people save the same record, the later save wins.

## Design

### Sign-in screen (§2.6)

```
                        --page
              ┌──────── panel, 400px ────────┐
              │ Accountable                  │
              │ Your customers and sales,    │
              │ in one place                 │
              │                              │
              │ Email                        │
              │ [                          ] │
              │ Password                     │
              │ [                          ] │
              │                              │
              │ [         Sign in          ] │
              │                              │
              │ Accounts are added by your   │
              │ team's admin.                │
              └──────────────────────────────┘
```
- One panel, 400px wide, centred on `--page`, with no top bar. It follows the theme in use (R-MODE-3).
- The wordmark sits at the top with the tagline under it in Instrument Serif.
- The fields have their labels above them, like every form (§2.6, in `docs/specs/records.md`). The email field is focused first and Enter signs in.
- "Sign in" is a full-width Sea Green button. While it waits, it reads "Signing in…" and can't be pressed again.
- Errors (R-AUTH-3) show under the field they're about, or above the button for the others, in `--alert-text`, and are announced to screen readers (`role="alert"`).
- A muted line at the foot says "Accounts are added by your team's admin."
- Before the app knows whether someone is signed in, it shows an empty `--page`. The session is read from the browser's storage, so this lasts a moment.

### The menu (§2.6)

- The button is a 36px circle filled with `--inverse`, with the initials in `--on-inverse`, semibold. Its aria-label is "Your account, Ana Ruiz".
- The menu is a Radix dropdown menu on `--panel` with `--shadow-menu`, aligned to the button's right edge, 240px wide:
  - the name in `--ink`, semibold, and the email in `--ink-muted` under it,
  - a `--line` divider,
  - "Theme" as a small muted label, then Light (Lucide Sun), Dark (Moon) and System (Monitor) as a radio group, with a check on the choice in use,
  - a `--line` divider,
  - "Sign out" (Lucide LogOut).
- It works with the keyboard: arrows move, Enter picks, Esc closes and gives focus back to the button. Picking a theme keeps the menu open, so the change can be seen and undone. Sign out closes it.

### Sign-in in the frontend (§2.7)

- On start-up the frontend loads `GET /api/config` for Supabase's address and publishable key, then creates the Supabase Auth client with them. The browser holds no other key.
- The Supabase client keeps the session in localStorage, signs in with `signInWithPassword` and renews the token before it runs out. Where storage is blocked, supabase-js keeps the session in memory instead, so signing in still works but lasts only until the page is reloaded.
- `auth/AuthGate.tsx` shows the sign-in screen while there's no session, and the app once there is one. When the session goes, for whatever reason, it clears the TanStack Query cache, so nothing fetched stays behind.
- A session that ends without the person choosing Sign out (Supabase couldn't renew it, or the API client's renewal failed) is a session that ended, so the sign-in screen says "Your session ended. Sign in again".
- The API client (`api/client.ts`) adds `Authorization: Bearer <access token>` to every request. A 401 makes it try to renew the session once and repeat the request. If that fails, the session ends and the sign-in screen shows (R-AUTH-4), and the request's error reads "Your session ended. Sign in again."
- Signing out calls `signOut({ scope: "local" })`, then clears the TanStack Query cache.
- The menu's name and email come from `GET /api/me`, so the frontend never works out a name itself. Initials use `lib/initials.ts`, the same code as the contact initials on board cards.

### Checking the token (§2.1)

- `backend/core/auth.py` holds the `current_user` dependency. Every route under `/api` uses it, except `/health` and `/config`.
- Supabase signs its access tokens with an asymmetric key. The backend verifies them against Supabase's public keys, from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`:
  - It fetches the keys once, keeps them in memory, and fetches them again only when a token names a key it doesn't know, at most once a minute.
  - It checks the signature, `exp`, `aud` (`authenticated`) and `iss` (`<SUPABASE_URL>/auth/v1`), and refuses anything else with a 401.
  - It doesn't call Supabase for each request, so a signed-in request costs no round trip.
- The person is `sub` (their Supabase user id), `email`, and `user_metadata.display_name`, all from the token. `current_user` gives the services a `User` with `id`, `email` and `name`, where `name` follows R-AUTH-6.
- A token stays valid until it expires, up to an hour, even after signing out elsewhere. This is how Supabase's tokens work, and it's accepted.

### Who did what in the data (§2.3)

Organizations, contacts, deals and activities each have four more columns, beside `created_at` and `updated_at`:

```
created_by_id    TEXT       -- the Supabase user id, null for the sample data
created_by_name  TEXT       -- the name at the time, "Sample data" for the sample data
updated_by_id    TEXT
updated_by_name  TEXT
```

- The services set them from the `User` they're given, never from the request. The request schemas have no such fields.
- The migration that adds them leaves them empty on existing rows.
- Stage-change entries don't record who made them.

### API (§2.4)

| Method and path | Purpose |
|---|---|
| `GET /config` | Open without a token. `{supabase_url, supabase_publishable_key}`, so the frontend can sign in |
| `GET /me` | The signed-in person: `{id, email, name}` |

Every organization, contact, deal and activity in a response carries `created_at`, `created_by_name`, `updated_at` and `updated_by_name`.
