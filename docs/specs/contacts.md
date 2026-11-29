# Spec: Contacts

Part of the spec for Accountable. Start from `docs/spec.md`: it summarizes the whole product and indexes the area files. A § number in a heading is the section of the spec that part belongs to, so references such as "spec §2.5" still lead here.

## Requirements

### Record (§1.2)

| Record | Fields (required in bold) | Notes |
|---|---|---|
| Contact | **name**, **status** (lead, qualified, customer), email, phone, job title, organization | Email must look like an email if given. A lead is a contact with the lead status; there's no separate list of leads. With no organization, a contact is an individual |

- **R-REC-8** A contact's status changes only by hand. Winning a deal doesn't turn its main contact into a customer.

### Deleting (§1.3)

- **R-DEL-2** Deleting a contact keeps the deals where it's the main contact and clears their main contact. It deletes the activities logged on the contact.

### Contacts table (§1.4)

- **R-TBL-4** The Contacts table has status filter chips (All, Lead, Qualified, Customer), and they work together with search.

### Contact page (§1.5)

- **R-PAGE-2** **Contact page**: the contact's details, a link to their organization, the deals where they're the main contact, and a timeline. You can log an activity from the page.

## Design

### Data model (§2.3)

```
contacts        name TEXT NOT NULL, email TEXT, phone TEXT, job_title TEXT,
                status TEXT NOT NULL CHECK IN (lead, qualified, customer),
                organization_id → organizations ON DELETE SET NULL,
                plus who added and last changed it (§2.3 in docs/specs/records.md)
```

### API (§2.4)

| Method and path | Purpose |
|---|---|
| `GET /contacts` | All contacts, with organization name, `deal_count` and `activity_count` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` on `/contacts` | As above. The detail includes who added and last changed it, the organization and the contact's deals |
| `GET /contacts/{id}/timeline` | Timeline entries, following R-PAGE-4 |
