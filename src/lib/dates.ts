// Calendar helpers that work on ISO date strings ("YYYY-MM-DD") and month keys ("YYYY-MM").
// All arithmetic uses UTC so results never depend on the machine's time zone.

export type MonthKey = `${number}-${string}`;

const pad = (n: number) => String(n).padStart(2, "0");

export const APP_TIME_ZONE = process.env.APP_TIME_ZONE || "Africa/Nairobi";

/** Today's date in the organisation's time zone. */
export function todayIso(timeZone = APP_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function monthKeyOf(iso: string): MonthKey {
  return iso.slice(0, 7) as MonthKey;
}

export function parseMonth(key: MonthKey): { year: number; month: number } {
  const [y, m] = key.split("-").map(Number);
  return { year: y, month: m };
}

export function addMonths(key: MonthKey, delta: number): MonthKey {
  const { year, month } = parseMonth(key);
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}` as MonthKey;
}

export function daysInMonth(key: MonthKey): number {
  const { year, month } = parseMonth(key);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthBounds(key: MonthKey): { start: string; end: string } {
  return { start: `${key}-01`, end: `${key}-${pad(daysInMonth(key))}` };
}

/** 0 = Monday … 6 = Sunday */
export function weekdayMonFirst(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function isWeekend(iso: string): boolean {
  return weekdayMonFirst(iso) >= 5;
}

/** Every date of the month, as ISO strings. */
export function datesOfMonth(key: MonthKey): string[] {
  return Array.from({ length: daysInMonth(key) }, (_, i) => `${key}-${pad(i + 1)}`);
}

/**
 * Calendar grid for a month, Monday-first, padded with nulls so that
 * the first date sits under its correct weekday. Length is a multiple of 7.
 */
export function monthGrid(key: MonthKey): (string | null)[] {
  const dates = datesOfMonth(key);
  const cells: (string | null)[] = Array(weekdayMonFirst(dates[0])).fill(null);
  cells.push(...dates);
  while (cells.length % 7) cells.push(null);
  return cells;
}

const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export function formatMonth(key: MonthKey, style: "long" | "short" = "long"): string {
  const { year, month } = parseMonth(key);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Fri, 27 Nov 2026" */
export function formatDayLong(iso: string): string {
  return utc(iso)
    .toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .replace(/^(\w+)\s/, "$1, ");
}

/** "17:05[:00]" -> minutes since midnight */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** minutes since midnight -> "05:00 PM" */
export function formatClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${pad(((h + 11) % 12) + 1)}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

/** minutes -> "8h 58m" */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)}h ${pad(total % 60)}m`;
}
