import { Link } from "react-router";

type Linked = {
  contact_id?: number | null;
  contact_name?: string | null;
  deal_id?: number | null;
  deal_name?: string | null;
  organization_id?: number | null;
  organization_name?: string | null;
};

/** What a follow-up or an entry is about, with context, as in the mockup:
 * "Halvorsen Freight · Fleet telematics" for a deal, "Ana Ruiz · Brightwell Clinics"
 * for a contact. Each part links to its record. */
export function RecordContext({ item, className }: { item: Linked; className?: string }) {
  const org = item.organization_id ? (
    <Link to={`/organizations/${item.organization_id}`}>{item.organization_name}</Link>
  ) : null;
  const parts = item.deal_id
    ? [
        org,
        <Link key="deal" to={`/deals/${item.deal_id}`}>
          {item.deal_name}
        </Link>,
      ]
    : item.contact_id
      ? [
          <Link key="contact" to={`/contacts/${item.contact_id}`}>
            {item.contact_name}
          </Link>,
          org,
        ]
      : [org];
  const shown = parts.filter(Boolean);
  return (
    <div className={className}>
      {shown.map((part, i) => (
        <span key={i}>
          {i > 0 && " · "}
          {part}
        </span>
      ))}
    </div>
  );
}
