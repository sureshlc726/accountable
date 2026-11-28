import { formatMoney, formatMoneyShort } from "./money";

test("negative full amounts put the sign before the currency", () => {
  expect(formatMoney(-4_850_000)).toBe("-US$48,500");
});

test("negative short amounts put the sign before the currency", () => {
  expect(formatMoneyShort(-4_850_000)).toBe("-US$48.5K");
  expect(formatMoneyShort(-120_000_000)).toBe("-US$1.2M");
  expect(formatMoneyShort(-95_000)).toBe("-US$950");
  expect(formatMoneyShort(-99_999_000)).toBe("-US$1M");
});
