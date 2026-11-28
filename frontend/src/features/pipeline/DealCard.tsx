import type { CSSProperties, HTMLAttributes } from "react";
import { Link } from "react-router";
import type { Deal } from "../../api/types";
import { LatePill } from "../../components/Display";
import { formatDayShort } from "../../lib/dates";
import { formatMoneyShort } from "../../lib/money";
import styles from "./Pipeline.module.css";

export function initials(name: string | null | undefined): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

/** A card on the board (R-PIPE-6). A late card is tinted Raspberry, with a Late
 * label and its date in Raspberry (R-PIPE-8). */
export function DealCard({
  deal,
  className = "",
  style,
  dragProps,
  innerRef,
}: {
  deal: Deal;
  className?: string;
  style?: CSSProperties;
  dragProps?: HTMLAttributes<HTMLDivElement>;
  innerRef?: (element: HTMLDivElement | null) => void;
}) {
  return (
    <div
      ref={innerRef}
      style={style}
      className={`${styles.card} ${deal.is_late ? styles.late : ""} ${className}`}
      data-deal-id={deal.id}
      data-late={deal.is_late || undefined}
      aria-label={`${deal.name}${deal.is_late ? ", late" : ""}`}
      {...dragProps}
    >
      <div className={styles.l1}>
        <Link to={`/deals/${deal.id}`} draggable={false}>
          {deal.name}
        </Link>
        <span className={styles.amount}>
          <span className="mono">{formatMoneyShort(deal.value_cents)}</span>
          <span className={`mono ${styles.pct}`}>{deal.probability}%</span>
        </span>
      </div>
      <div className={styles.l2}>
        <span className={styles.org}>{deal.organization_name ?? "No organization"}</span>
        {deal.is_late && <LatePill />}
        {deal.close_date && (
          <span className={`mono ${deal.is_late ? styles.lateDate : ""}`}>{formatDayShort(deal.close_date)}</span>
        )}
        {deal.contact_name && (
          <span className={styles.who} title={deal.contact_name} aria-label={`Main contact ${deal.contact_name}`}>
            {initials(deal.contact_name)}
          </span>
        )}
      </div>
    </div>
  );
}
