# Spec: Organizations

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements

### Record (§1.2)

| Record | Fields (required in bold) | Notes |
|---|---|---|
| Organization | **name**, website, industry, notes | Industry is free text, with suggestions from the values already used |

### Deleting (§1.3)

- **R-DEL-1** Deleting an organization keeps its contacts and deals, and clears their organization.

### Organization page (§1.5)

- **R-PAGE-1** **Organization page**: the organization's details, its contacts and its deals, with Edit and Delete for the organization. From the page you can add a contact or a deal with this organization already filled in.

## Design

### Data model (§2.3)

```
organizations   name TEXT NOT NULL, website TEXT, industry TEXT, notes TEXT,
                plus who added and last changed it (§2.3 in docs/specs/records.md)
```

### API (§2.4)

| Method and path | Purpose |
|---|---|
| `GET /organizations` | All organizations, with `contact_count`, `open_deal_count`, `open_value_cents` |
| `POST /organizations` | Create |
| `GET /organizations/{id}` | Details, with who added and last changed it, plus its contacts and deals |
| `PATCH /organizations/{id}` | Update the fields sent |
| `DELETE /organizations/{id}` | Delete, following R-DEL-1 |
