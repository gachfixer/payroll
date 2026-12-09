import { addMonths, isMonthKey, monthKeyOf, type MonthKey } from "@/lib/dates";
import { ATTENDANCE_TABS, type AttendanceTab } from "@/components/attendance/links";

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Selected month from ?month=YYYY-MM, defaulting to the most recent completed month. */
export function resolveMonth(params: Params, today: string): MonthKey {
  const month = first(params.month);
  return isMonthKey(month) ? month : addMonths(monthKeyOf(today), -1);
}

export function resolveTab(params: Params): AttendanceTab {
  const tab = first(params.tab);
  return ATTENDANCE_TABS.includes(tab as AttendanceTab) ? (tab as AttendanceTab) : "attendance";
}

/** Months Jan..Dec of the month's year, stopping at the current month. Empty for future years. */
export function yearMonths(month: MonthKey, today: string): { from: MonthKey; to: MonthKey } | null {
  const year = month.slice(0, 4);
  const current = monthKeyOf(today);
  const from = `${year}-01` as MonthKey;
  const to = (`${year}-12` < current ? `${year}-12` : current) as MonthKey;
  return from <= to ? { from, to } : null;
}
