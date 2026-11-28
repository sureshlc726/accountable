import {
  addDays,
  daysBetween,
  daysOverdue,
  formatDay,
  formatDayShort,
  formatLongDay,
  formatMonth,
  formatTime,
  formatWeekdayDay,
  relativeDay,
} from "./dates";

test("display formats", () => {
  expect(formatDay("2026-11-27")).toBe("27 Nov 2026");
  expect(formatDayShort("2026-01-05")).toBe("5 Jan");
  expect(formatMonth("2025-12-01")).toBe("Dec 25");
  expect(formatLongDay("2026-11-27")).toBe("Friday 27 November 2026");
  expect(formatWeekdayDay("2026-11-30")).toBe("Mon 30 Nov");
});

test("calendar arithmetic across months and years", () => {
  expect(daysBetween("2026-11-27", "2026-12-04")).toBe(7);
  expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  expect(addDays("2026-11-27", 7)).toBe("2026-12-04");
  expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
});

test("days overdue", () => {
  expect(daysOverdue("2026-11-20", "2026-11-27")).toBe(7);
  expect(daysOverdue("2026-11-27", "2026-11-27")).toBe(0);
  expect(daysOverdue("2026-11-30", "2026-11-27")).toBe(0);
});

test("relative days come from the given today, not the browser's clock", () => {
  const today = "2026-11-27";
  expect(relativeDay("2026-11-27", today)).toBe("Today");
  expect(relativeDay("2026-11-26", today)).toBe("Yesterday");
  expect(relativeDay("2026-11-28", today)).toBe("Tomorrow");
  expect(relativeDay("2026-11-20", today)).toBe("20 Nov");
  expect(relativeDay("2025-11-20", today)).toBe("20 Nov 2025");
});

test("UTC timestamps are shown in local time", () => {
  const timestamp = "2026-11-27T03:15:00.000000+00:00";
  const local = new Date(timestamp);
  const expected = `${String(local.getHours()).padStart(2, "0")}:${String(local.getMinutes()).padStart(2, "0")}`;
  expect(formatTime(timestamp)).toBe(expected);
});
