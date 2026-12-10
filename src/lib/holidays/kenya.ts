// Kenya's recurring public holidays, computed for any year. Pure functions (no database).
//
// Covers the fixed-date holidays in the Public Holidays Act plus Good Friday and Easter Monday.
// Eid al-Fitr (and any one-off days) depend on the moon or on a gazette notice, so they are
// added by hand. When a holiday falls on a Sunday, the next free weekday is observed instead.
// Always check the result against the Kenya Gazette.

export interface HolidayEntry {
  date: string; // YYYY-MM-DD
  name: string;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Western (Gregorian) Easter Sunday: anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(utc(year, month, day));
}

const FIXED: [number, number, string][] = [
  [1, 1, "New Year's Day"],
  [5, 1, "Labour Day"],
  [6, 1, "Madaraka Day"],
  [10, 10, "Mazingira Day"],
  [10, 20, "Mashujaa Day"],
  [12, 12, "Jamhuri Day"],
  [12, 25, "Christmas Day"],
  [12, 26, "Boxing Day"],
];

/** Kenya's recurring public holidays for a year, in date order, with Sunday holidays moved. */
export function kenyaHolidays(year: number): HolidayEntry[] {
  const easter = utc(...(easterSunday(year).split("-").map(Number) as [number, number, number]));
  const actual: { date: Date; name: string }[] = [
    ...FIXED.map(([m, d, name]) => ({ date: utc(year, m, d), name })),
    { date: addDays(easter, -2), name: "Good Friday" },
    { date: addDays(easter, 1), name: "Easter Monday" },
  ].sort((x, y) => x.date.getTime() - y.date.getTime());

  // Days already taken by a holiday that is not itself being moved.
  const taken = new Set(actual.filter((h) => h.date.getUTCDay() !== 0).map((h) => iso(h.date)));
  const out: HolidayEntry[] = [];
  for (const h of actual) {
    if (h.date.getUTCDay() !== 0) {
      out.push({ date: iso(h.date), name: h.name });
      continue;
    }
    let observed = addDays(h.date, 1);
    while (taken.has(iso(observed)) || observed.getUTCDay() === 0 || observed.getUTCDay() === 6) observed = addDays(observed, 1);
    taken.add(iso(observed));
    out.push({ date: iso(observed), name: `${h.name} (observed)` });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}
