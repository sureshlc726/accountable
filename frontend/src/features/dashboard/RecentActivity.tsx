import { ArrowRightLeft, FileText, Mail, Phone } from "lucide-react";
import { useMeta } from "../../api/meta";
import type { RecentEntry } from "../../api/types";
import { formatTime, relativeDay } from "../../lib/dates";
import styles from "./Dashboard.module.css";
import { RecordContext } from "./RecordContext";

const ICONS = { note: FileText, call: Phone, email: Mail };

/** The 10 latest entries: activities and stage changes together (R-DASH-6). */
export function RecentActivity({ entries }: { entries: RecentEntry[] }) {
  const { today } = useMeta();
  return (
    <section className="panel" aria-label="Recent activity">
      <h2 className={styles.panelHead}>Recent activity</h2>
      {entries.length === 0 ? (
        <p className={styles.empty}>Nothing has happened yet</p>
      ) : (
        <ol className={styles.list}>
          {entries.map((entry) => {
            const Icon = entry.kind === "stage_change" ? ArrowRightLeft : ICONS[entry.type ?? "note"];
            const day = relativeDay(entry.date, today);
            return (
              <li key={`${entry.kind}-${entry.id}`} className={styles.entry}>
                <span className={`${styles.dot} ${entry.kind === "stage_change" ? styles.stageDot : ""}`}>
                  <Icon size={15} aria-hidden="true" />
                </span>
                <div>
                  <div className={styles.text}>{entry.description}</div>
                  <RecordContext item={entry} className={styles.for} />
                  {entry.created_by_name && <div className={styles.for}>by {entry.created_by_name}</div>}
                </div>
                <span className={styles.when}>{day === "Today" ? `Today, ${formatTime(entry.entered_at)}` : day}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
