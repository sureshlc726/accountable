# Spec: Search

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

The search box in the top bar, which finds any organization, contact or deal from any page. Each table keeps its own search as well (R-TBL-2, in `docs/specs/records.md`).

## Requirements (§1.12)

- **R-SRCH-1** A search box sits in the top bar on every page. Pressing `/` anywhere outside a text field puts the cursor in it.
- **R-SRCH-2** It finds organizations, contacts and deals whose name contains what was typed, anywhere in the name, ignoring case. "north" finds "Northwind Ltd" and "Dunorth Freight".
  - It starts searching once 2 characters are typed, leaving out spaces at either end.
  - `%` and `_` are matched as themselves, not as wildcards.
  - It gives the same results on SQLite and on Postgres, for names written in the letters A–Z (see the design below).
- **R-SRCH-3** Results show in a list under the box, in three groups: Organizations, Contacts, then Deals. A group with no matches is left out.
  - Each group shows up to 5 matches: names that start with the search first, then the rest, each part in A–Z order.
  - Each match shows its name and one muted detail: an organization's industry, a contact's organization, a deal's organization and stage.
- **R-SRCH-4** Clicking a match, or picking it with the arrow keys and Enter, opens its record page, closes the list and clears the box. Esc closes the list, and a second Esc clears the box.
- **R-SRCH-5** With no matches, the list says "No organizations, contacts or deals match 'xyz'". If the search fails, it says "Couldn't search. Try again."

## Design

### Search box (§2.6)

- The box is 240px wide, with a Lucide Search icon inside it on the left and a small `/` key hint on the right. The placeholder reads "Search".
- The results list drops from the box on `--panel` with `--shadow-menu`, 400px wide, like the picker menus. It's built with cmdk, which the comboboxes already use, so it follows the combobox pattern for screen readers.
  - Group headings are small muted labels.
  - Each match has its section's Lucide icon (Building2, Users or DollarSign), the name in `--ink` with the matched part in semibold, and the detail in `--ink-muted`. A deal's stage shows as its colored dot.
  - The picked match has a `--hover` background.
- The search waits 150ms after the last key before asking the backend. While it waits for results, the list keeps the previous ones. The first time, it shows two `--skeleton` rows.

### Searching in the backend (§2.4)

| Method and path | Purpose |
|---|---|
| `GET /search?q=` | `{organizations, contacts, deals}`, up to 5 of each, following R-SRCH-2 and R-SRCH-3. Each organization has `id`, `name` and `industry`; each contact `id`, `name`, `organization_name`; each deal `id`, `name`, `stage`, `organization_name`. A `q` shorter than 2 characters gives three empty lists |

- `backend/crm/search/` gathers the results. Each record module's service has a `search(conn, q, limit)` function, so the search module never reaches into another module's tables.
- The match is `lower(name) LIKE lower(:q)` with `%` added at each end, and `%`, `_` and `\` escaped in `q`. SQLAlchemy writes the same SQL for both databases, so the results match on both.
- `lower()` changes only A–Z on SQLite, but every letter on Postgres. A name with other letters, such as "Émile", is found ignoring case on Postgres, but on SQLite only when the case of those letters matches. The sample data uses only A–Z letters, so both databases give the same results on it.
