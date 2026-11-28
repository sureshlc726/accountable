import type { FollowUp } from "../api/types";
import { daysBetween } from "./dates";

export type FollowUpState = "done" | "overdue" | "today" | "upcoming";

/** The state of an activity's follow-up, or null when it has none. */
export function followUpState(
  activity: { follow_up_on?: string | null; done: boolean },
  today: string,
): FollowUpState | null {
  if (!activity.follow_up_on) return null;
  if (activity.done) return "done";
  const diff = daysBetween(today, activity.follow_up_on);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  return "upcoming";
}

/** R-DASH-5: overdue first, oldest first; then the next 7 days in date order. */
export function groupFollowUps(items: FollowUp[], today: string): { overdue: FollowUp[]; upcoming: FollowUp[] } {
  const byDate = (a: FollowUp, b: FollowUp) =>
    a.follow_up_on.localeCompare(b.follow_up_on) || a.activity_id - b.activity_id;
  const overdue = items.filter((f) => f.follow_up_on < today).sort(byDate);
  const upcoming = items.filter((f) => f.follow_up_on >= today && daysBetween(today, f.follow_up_on) <= 7).sort(byDate);
  return { overdue, upcoming };
}
