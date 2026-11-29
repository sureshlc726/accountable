import { ArrowRightLeft, Check, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useMeta } from "../api/meta";
import { useDeleteActivity, useUpdateActivity } from "../api/queries";
import type { Activity, TimelineEntry } from "../api/types";
import { daysOverdue, formatDayShort, formatTime, relativeDay } from "../lib/dates";
import { followUpState } from "../lib/followUps";
import { toastError } from "../lib/forms";
import { ACTIVITY_TYPES, ActivityEditDialog, ActivityForm } from "./ActivityForm";
import { activityDeleteText, ConfirmDelete } from "./ConfirmDelete";
import { plural } from "./Display";
import { Tip } from "./Tip";
import styles from "./Timeline.module.css";

function FollowUpPill({ activity, today }: { activity: Activity; today: string }) {
  const state = followUpState(activity, today);
  if (!state || !activity.follow_up_on) return null;
  const text = {
    done: `Follow-up done`,
    overdue: `Follow-up overdue ${plural(daysOverdue(activity.follow_up_on, today), "day")}`,
    today: "Follow-up due today",
    upcoming: `Follow-up ${formatDayShort(activity.follow_up_on)}`,
  }[state];
  return <span className={`pill ${styles.followUp} ${styles[state]}`}>{text}</span>;
}

/** A contact's or a deal's history, newest first (R-PAGE-4), with "Log activity" at the top. */
export function Timeline({
  entries,
  target,
  showDeal,
}: {
  entries: TimelineEntry[];
  target: { contact_id: number } | { deal_id: number };
  showDeal?: boolean;
}) {
  const meta = useMeta();
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const label = (stage: string) => meta.stages.find((s) => s.key === stage)?.label ?? stage;

  const toggleDone = async (activity: Activity) => {
    try {
      await update.mutateAsync({ id: activity.id, body: { done: !activity.done } });
      toast.success(activity.done ? "Follow-up reopened" : "Follow-up done");
    } catch (error) {
      toastError(error, "Couldn't save the activity.");
    }
  };

  return (
    <section className={`panel ${styles.panel}`} aria-label="Timeline">
      <h2>Timeline</h2>
      <ActivityForm target={target} />
      {entries.length === 0 ? (
        <p className={styles.empty}>Nothing logged yet</p>
      ) : (
        <ol className={styles.list}>
          {entries.map((entry) => {
            if (entry.kind === "stage_change") {
              return (
                <li key={`s${entry.id}`} className={styles.entry}>
                  <span className={`${styles.icon} ${styles.stageIcon}`}>
                    <ArrowRightLeft size={15} aria-hidden="true" />
                  </span>
                  <div>
                    <div className={styles.text}>
                      Moved from {label(entry.from_stage ?? "")} to {label(entry.to_stage ?? "")}
                    </div>
                    <div className={styles.meta}>
                      <span>
                        {relativeDay(entry.date, meta.today)}, {formatTime(entry.entered_at)}
                      </span>
                    </div>
                  </div>
                  <span />
                </li>
              );
            }
            const activity = entry.activity as Activity;
            const type = ACTIVITY_TYPES.find((t) => t.value === activity.type) ?? ACTIVITY_TYPES[0]!;
            const Icon = type.icon;
            return (
              <li key={`a${entry.id}`} className={styles.entry}>
                <span className={styles.icon} title={type.label}>
                  <Icon size={15} aria-label={type.label} />
                </span>
                <div>
                  <div className={styles.text}>{activity.description}</div>
                  <div className={styles.meta}>
                    <span>
                      {type.label} · {relativeDay(activity.occurred_on, meta.today)}
                      {activity.created_by_name && ` · by ${activity.created_by_name}`}
                    </span>
                    {showDeal && activity.deal_id && (
                      <span>
                        on <Link to={`/deals/${activity.deal_id}`}>{activity.deal_name}</Link>
                      </span>
                    )}
                    <FollowUpPill activity={activity} today={meta.today} />
                  </div>
                </div>
                <div className={styles.actions}>
                  {activity.follow_up_on && (
                    <Tip label={activity.done ? "Mark not done" : "Mark done"}>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={activity.done ? "Mark not done" : "Mark done"}
                        onClick={() => toggleDone(activity)}
                      >
                        {activity.done ? (
                          <RotateCcw size={15} aria-hidden="true" />
                        ) : (
                          <Check size={15} aria-hidden="true" />
                        )}
                      </button>
                    </Tip>
                  )}
                  <Tip label="Edit">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Edit activity"
                      onClick={() => setEditing(activity)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  </Tip>
                  <Tip label="Delete">
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label="Delete activity"
                      onClick={() => setDeleting(activity)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </Tip>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {editing && <ActivityEditDialog activity={editing} onOpenChange={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDelete
          open
          onOpenChange={() => setDeleting(null)}
          title="Delete this activity?"
          consequence={activityDeleteText()}
          busy={remove.isPending}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(deleting.id);
              toast.success("Activity deleted");
              setDeleting(null);
            } catch (error) {
              toastError(error, "Couldn't delete the activity.");
            }
          }}
        />
      )}
    </section>
  );
}
