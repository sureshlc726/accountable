import { centsToDollars, dollarsToCents, formatMoney, formatMoneyShort } from "./money";

test("full amounts always show the currency, in whole dollars", () => {
  expect(formatMoney(4_850_000)).toBe("US$48,500");
  expect(formatMoney(0)).toBe("US$0");
  expect(formatMoney(12_345_678_9)).toBe("US$1,234,568");
  expect(formatMoney(4_850_049)).toBe("US$48,500");
  expect(formatMoney(4_850_050)).toBe("US$48,501");
});

test("short amounts for tiles, headers and cards", () => {
  expect(formatMoneyShort(4_850_000)).toBe("US$48.5K");
  expect(formatMoneyShort(5_000_000)).toBe("US$50K");
  expect(formatMoneyShort(120_000_000)).toBe("US$1.2M");
  expect(formatMoneyShort(288_100_000)).toBe("US$2.88M");
  expect(formatMoneyShort(190_300_000)).toBe("US$1.9M");
  expect(formatMoneyShort(95_000)).toBe("US$950");
  expect(formatMoneyShort(0)).toBe("US$0");
  expect(formatMoneyShort(99_999_000)).toBe("US$1M");
});

test("dollars and cents", () => {
  expect(dollarsToCents(48_500)).toBe(4_850_000);
  expect(dollarsToCents(19.99)).toBe(1999);
  expect(centsToDollars(4_850_049)).toBe(48_500);
});
