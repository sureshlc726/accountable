import type { StageMeta } from "../api/types";
import { isLate } from "./late";

const stages: StageMeta[] = [
  { key: "new", label: "New", probability: 10, is_open: true },
  { key: "proposal", label: "Proposal", probability: 50, is_open: true },
  { key: "won", label: "Won", probability: 100, is_open: false },
  { key: "lost", label: "Lost", probability: 0, is_open: false },
];
const today = "2026-11-27";

test("open and dated before today is late", () => {
  expect(isLate("proposal", "2026-11-26", today, stages)).toBe(true);
});
test("dated today or later is not late", () => {
  expect(isLate("proposal", "2026-11-27", today, stages)).toBe(false);
  expect(isLate("new", "2026-12-01", today, stages)).toBe(false);
});
test("won and lost are never late", () => {
  expect(isLate("won", "2026-01-01", today, stages)).toBe(false);
  expect(isLate("lost", "2026-01-01", today, stages)).toBe(false);
});
test("no close date is never late", () => {
  expect(isLate("new", null, today, stages)).toBe(false);
});
