export const TIME_ZONE = "Asia/Karachi";

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

// A DATE column ("2026-12-24") is a calendar day, so it is read at noon UTC
// to make sure the time zone cannot move it to another day.
function partsOf(value: string): Record<string, string> {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value);
  const parts: Record<string, string> = Object.fromEntries(partsFormat.formatToParts(date).map((p) => [p.type, p.value]));
  return { ...parts, monthName: MONTHS[Number(parts.month) - 1] };
}

/** "24 Dec 2026" */
export function formatDate(value: string): string {
  const p = partsOf(value);
  return `${p.day} ${p.monthName.slice(0, 3)} ${p.year}`;
}

/** "24 Dec 2026, 5:30 PM" */
export function formatDateTime(value: string): string {
  const p = partsOf(value);
  return `${formatDate(value)}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** "December 2026" */
export function formatMonth(value: string): string {
  const p = partsOf(value);
  return `${p.monthName} ${p.year}`;
}

/** The calendar day in Pakistan of a moment: "2026-12-24". */
export function karachiDate(value: string | Date): string {
  const p = partsOf(typeof value === "string" ? value : value.toISOString());
  return `${p.year}-${p.month.padStart(2, "0")}-${p.day.padStart(2, "0")}`;
}

/** The first day of that month in Pakistan: "2026-12-01". */
export function karachiMonth(value: string | Date): string {
  return `${karachiDate(value).slice(0, 7)}-01`;
}

// Pakistan is UTC+5 all year (no daylight saving).
export function startOfToday(now: Date = new Date()): Date {
  return new Date(`${karachiDate(now)}T00:00:00+05:00`);
}

export function startOfMonth(now: Date = new Date()): Date {
  return new Date(`${karachiMonth(now)}T00:00:00+05:00`);
}

/** "5:45 PM" */
export function formatTime(value: string): string {
  const p = partsOf(value);
  return `${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** The first and last day of a month given as "YYYY-MM-01". */
export function monthRange(month: string): { from: string; to: string } {
  const [year, number] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: month, to: `${month.slice(0, 8)}${last}` };
}

/** The last `count` days in Pakistan as "YYYY-MM-DD", oldest first. */
export function lastDays(count: number, now: Date = new Date()): string[] {
  // Pakistan has no daylight saving time, so every day is 24 hours.
  return Array.from({ length: count }, (_, i) => karachiDate(new Date(now.getTime() - (count - 1 - i) * 86_400_000).toISOString()));
}
