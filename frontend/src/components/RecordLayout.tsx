import type { ReactNode } from "react";
import { Link } from "react-router";
import styles from "./RecordLayout.module.css";

export { styles as recordStyles };

/** The top of a record's page: "Contacts / Ana Ruiz", the name, pills and actions. */
export function RecordHeader({
  section,
  sectionTo,
  title,
  pills,
  actions,
}: {
  section: string;
  sectionTo: string;
  title: string;
  pills?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div
      style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}
    >
      <div style={{ minWidth: 0 }}>
        <nav aria-label="Breadcrumb" className={styles.crumbs}>
          <Link to={sectionTo}>{section}</Link> / <span>{title}</span>
        </nav>
        <div className={styles.titleRow}>
          <h1>{title}</h1>
          {pills}
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>{actions}</div>
    </div>
  );
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={styles.details}>
      {items.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>{value ?? <span className="muted">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
