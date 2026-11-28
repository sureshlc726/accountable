import { formatDay, formatMonth } from "./dates";

test("a date without its day is read as the first of the month", () => {
  expect(formatMonth("2025-12")).toBe("Dec 25");
  expect(formatDay("2025-12")).toBe("1 Dec 2025");
});

test("a date with only its year is read as the first of January", () => {
  expect(formatDay("2026")).toBe("1 Jan 2026");
});
