import type { FollowUp } from "../api/types";
import { groupFollowUps } from "./followUps";

const followUp = (id: number, due: string): FollowUp => ({
  activity_id: id,
  type: "email",
  description: `Follow-up ${id}`,
  follow_up_on: due,
  days_overdue: 0,
  contact_id: 1,
  contact_name: "Ana Ruiz",
  deal_id: null,
  deal_name: null,
});

test("follow-ups due on the same day keep the order they were logged in (R-DASH-5)", () => {
  const { overdue, upcoming } = groupFollowUps(
    [followUp(8, "2026-11-30"), followUp(3, "2026-11-30"), followUp(9, "2026-11-20"), followUp(2, "2026-11-20")],
    "2026-11-27",
  );
  expect(overdue.map((f) => f.activity_id)).toEqual([2, 9]);
  expect(upcoming.map((f) => f.activity_id)).toEqual([3, 8]);
});
