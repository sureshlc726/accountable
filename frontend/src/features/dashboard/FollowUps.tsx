import { Check } from "lucide-react";
import { toast } from "sonner";
import { useMeta } from "../../api/meta";
import { useUpdateActivity } from "../../api/queries";
import type { FollowUp } from "../../api/types";
import { plural } from "../../components/Display";
import { daysOverdue, formatWeekdayDay } from "../../lib/dates";
import { groupFollowUps } from "../../lib/followUps";
import { toastError } from "../../lib/forms";
import styles from "./Dashboard.module.css";
import { RecordContext } from "./RecordContext";

function Item({ item, today, onDone }: { item: FollowUp; today: string; onDone: (item: FollowUp) => void }) {
  const late = daysOverdue(item.follow_up_on, today);
  return (
    <li className={styles.followUp}>
      <button
        type="button"
        role="checkbox"
        aria-checked="false"
        className={styles.check}
        aria-label={`Mark done: ${item.description}`}
        onClick={() => onDone(item)}
      >
        <Check size={12} aria-hidden="true" />
      </button>
      <div>
        <div className={styles.text}>{item.description}</div>
        <RecordContext item={item} className={styles.for} />
      </div>
      <span className={`${styles.due} ${late ? styles.overdue : ""}`}>
        {late
          ? `${plural(late, "day")} overdue`
          : item.follow_up_on === today
            ? "Today"
            : formatWeekdayDay(item.follow_up_on)}
      </span>
    </li>
  );
}

/** Follow-ups not yet done: overdue first (oldest first), then the next 7 days (R-DASH-5). */
export function FollowUps({ items }: { items: FollowUp[] }) {
  const { today } = useMeta();
  const update = useUpdateActivity();
  const { overdue, upcoming } = groupFollowUps(items, today);
  const markDone = async (item: FollowUp) => {
    try {
      await update.mutateAsync({ id: item.activity_id, body: { done: true } });
      toast.success("Follow-up done");
    } catch (error) {
      toastError(error, "Couldn't save the follow-up.");
    }
  };
  return (
    <section className="panel" aria-label="Follow-ups">
      <h2>Follow-ups</h2>
      {overdue.length + upcoming.length === 0 ? (
        <p className={styles.empty}>No follow-ups due in the next 7 days</p>
      ) : (
        <>
          {overdue.length > 0 && (
            <>
              <div className={styles.group}>
                Overdue <span className={`${styles.groupCount} ${styles.alert}`}>{overdue.length}</span>
              </div>
              <ul className={styles.list} aria-label="Overdue">
                {overdue.map((item) => (
                  <Item key={item.activity_id} item={item} today={today} onDone={markDone} />
                ))}
              </ul>
            </>
          )}
          {upcoming.length > 0 && (
            <>
              <div className={styles.group}>
                Next 7 days <span className={styles.groupCount}>{upcoming.length}</span>
              </div>
              <ul className={styles.list} aria-label="Next 7 days">
                {upcoming.map((item) => (
                  <Item key={item.activity_id} item={item} today={today} onDone={markDone} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
