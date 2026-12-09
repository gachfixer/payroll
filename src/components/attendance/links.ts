import type { MonthKey } from "@/lib/dates";

export type AttendanceTab = "attendance" | "summary" | "trend";
export const ATTENDANCE_TABS: AttendanceTab[] = ["attendance", "summary", "trend"];

export function attendanceHref(month: MonthKey, tab: AttendanceTab = "attendance"): string {
  const params = new URLSearchParams({ month });
  if (tab !== "attendance") params.set("tab", tab);
  return `/my-attendance?${params}`;
}

export function historyHref(month: MonthKey, status?: string): string {
  const params = new URLSearchParams({ month });
  if (status && status !== "all") params.set("status", status);
  return `/my-attendance/history?${params}`;
}
