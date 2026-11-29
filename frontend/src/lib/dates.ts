// Calendar dates travel as "YYYY-MM-DD" strings and are compared as such, so the
// browser's own time zone never changes a business date. "Today" always comes
// from GET /api/meta, never from the browser's clock.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86_400_000;

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

function toUtcMs(iso: string): number {
  const [y, m, d] = parts(iso);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 27 Nov 2026 */
export function formatDay(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 27 Nov */
export function formatDayShort(iso: string): string {
  const [, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Dec 25, for the first day of a month */
export function formatMonth(iso: string): string {
  const [y, m] = parts(iso);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

/** Calendar days from `from` to `to`: positive when `to` is later. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export function addDays(iso: string, days: number): string {
  return fromUtcMs(toUtcMs(iso) + days * DAY_MS);
}

/** How many days a due date is past today; 0 when it isn't overdue. */
export function daysOverdue(due: string, today: string): number {
  return Math.max(0, daysBetween(due, today));
}

/** "Today", "Yesterday", "Tomorrow", 27 Nov, or 27 Nov 2025 for another year */
export function relativeDay(iso: string, today: string): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return "Today";
  if (diff === -1) return "Yesterday";
  if (diff === 1) return "Tomorrow";
  return iso.slice(0, 4) === today.slice(0, 4) ? formatDayShort(iso) : formatDay(iso);
}

/** The calendar date of a UTC timestamp in the viewer's own time zone, as "YYYY-MM-DD" */
export function localDate(timestamp: string): string {
  const moment = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

/** The local time of a UTC timestamp, such as 10:42 */
export function formatTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

/** "Friday 27 November 2026" */
export function formatLongDay(iso: string): string {
  const [y, m, d] = parts(iso);
  const weekday = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  return `${weekday} ${d} ${month} ${y}`;
}

/** Mon 30 Nov */
export function formatWeekdayDay(iso: string): string {
  const [y, m, d] = parts(iso);
  const weekday = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  return `${weekday} ${d} ${MONTHS[m - 1]}`;
}
