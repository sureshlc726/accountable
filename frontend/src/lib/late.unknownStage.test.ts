import type { StageMeta } from "../api/types";
import { isLate } from "./late";

test("a deal at a stage the app doesn't know is never late (R-REC-4)", () => {
  const stages: StageMeta[] = [{ key: "new", label: "New", probability: 10, is_open: true }];
  expect(isLate("proposal", "2026-01-01", "2026-11-27", stages)).toBe(false);
});
