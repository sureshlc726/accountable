import type { FollowUp } from "../api/types";
import { followUpState, groupFollowUps } from "./followUps";

const today = "2026-11-27";
const item = (id: number, due: string): FollowUp => ({
  activity_id: id,
  type: "call",
  description: `Follow-up ${id}`,
  follow_up_on: due,
  days_overdue: 0,
  contact_id: 1,
  contact_name: "Ana Ruiz",
  deal_id: null,
  deal_name: null,
});

test("overdue first, oldest first; then the next 7 days in date order", () => {
  const { overdue, upcoming } = groupFollowUps(
    [
      item(1, "2026-11-30"),
      item(2, "2026-11-25"),
      item(3, "2026-11-27"),
      item(4, "2026-11-20"),
      item(5, "2026-12-04"),
      item(6, "2026-12-05"),
    ],
    today,
  );
  expect(overdue.map((f) => f.activity_id)).toEqual([4, 2]);
  expect(upcoming.map((f) => f.activity_id)).toEqual([3, 1, 5]);
});

test("follow-up states", () => {
  expect(followUpState({ follow_up_on: null, done: false }, today)).toBeNull();
  expect(followUpState({ follow_up_on: "2026-11-20", done: true }, today)).toBe("done");
  expect(followUpState({ follow_up_on: "2026-11-20", done: false }, today)).toBe("overdue");
  expect(followUpState({ follow_up_on: "2026-11-27", done: false }, today)).toBe("today");
  expect(followUpState({ follow_up_on: "2026-12-01", done: false }, today)).toBe("upcoming");
});
