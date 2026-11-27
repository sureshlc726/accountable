// Money is stored and sent as whole cents, and always shown with its currency.

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** US$48,500 */
export function formatMoney(cents: number): string {
  const dollars = Math.round(cents / 100);
  return `${dollars < 0 ? "-" : ""}US$${whole.format(Math.abs(dollars))}`;
}

function trim(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

/** US$48.5K, US$1.2M, US$950: for tiles, column headers and cards. */
export function formatMoneyShort(cents: number): string {
  const dollars = Math.round(cents / 100);
  const size = Math.abs(dollars);
  const sign = dollars < 0 ? "-" : "";
  if (size >= 1_000_000) return `${sign}US$${trim(size / 1_000_000, 2)}M`;
  if (size >= 1_000) {
    const thousands = Number(trim(size / 1_000, 1));
    if (thousands >= 1000) return `${sign}US$1M`;
    return `${sign}US$${thousands}K`;
  }
  return `${sign}US$${size}`;
}

export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export function centsToDollars(cents: number): number {
  return Math.round(cents / 100);
}
