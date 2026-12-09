// Pure attendance rules: turn raw check-in/out records into day statuses and summaries.
// No I/O here, so the same rules can be reused once a real attendance API exists.
import { datesOfMonth, isWeekend, timeToMinutes, type MonthKey } from "@/lib/dates";
import type { AttendanceDay, AttendanceRecord, AttendanceSummary, Holiday, LeaveSpan, MonthAttendance, WorkPolicy } from "./types";

export function classifyDay(
  date: string,
  record: AttendanceRecord | undefined,
  policy: WorkPolicy,
  today: string,
  holiday?: Holiday,
  leaveType?: string,
): AttendanceDay {
  const checkIn = record ? timeToMinutes(record.checkIn) : null;
  const checkOut = record?.checkOut ? timeToMinutes(record.checkOut) : null;
  const base = {
    date,
    checkInMinutes: checkIn,
    checkOutMinutes: checkOut,
    workedMinutes: checkIn !== null && checkOut !== null ? checkOut - checkIn : null,
    holidayName: holiday?.name,
    leaveType,
  };

  if (isWeekend(date) || holiday) return { ...base, status: "off" };
  if (leaveType && checkIn === null && date >= policy.trackingStart) return { ...base, status: "leave" };
  if (date < policy.trackingStart || date > today || (date === today && checkIn === null)) {
    return { ...base, status: "none" };
  }
  if (checkIn === null) return { ...base, status: "absent" };
  if (checkIn > policy.startMinutes + policy.graceMinutes) return { ...base, status: "late" };
  // A day still in progress (today, no check-out yet) is not an early exit.
  if (checkOut !== null && checkOut < policy.endMinutes) return { ...base, status: "early_exit" };
  return { ...base, status: "present" };
}

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

export function summarise(month: MonthKey, days: AttendanceDay[]): AttendanceSummary {
  const counted = days.filter((d) => d.status !== "off" && d.status !== "none" && d.status !== "leave");
  const attended = counted.filter((d) => d.status !== "absent");
  const worked = attended.map((d) => d.workedMinutes).filter((m): m is number => m !== null);
  const workingDays = counted.length;
  return {
    month,
    workingDays,
    presentDays: attended.length,
    absentDays: counted.length - attended.length,
    leaveDays: days.filter((d) => d.status === "leave").length,
    lateEntries: counted.filter((d) => d.status === "late").length,
    earlyExits: counted.filter((d) => d.status === "early_exit").length,
    attendanceRate: workingDays ? (attended.length / workingDays) * 100 : null,
    totalWorkedMinutes: worked.reduce((a, b) => a + b, 0),
    averageWorkedMinutes: average(worked),
    averageCheckInMinutes: average(attended.map((d) => d.checkInMinutes!)),
    averageCheckOutMinutes: average(
      attended.map((d) => d.checkOutMinutes).filter((m): m is number => m !== null),
    ),
  };
}

export function buildMonth(
  month: MonthKey,
  records: AttendanceRecord[],
  holidays: Holiday[],
  policy: WorkPolicy,
  today: string,
  leave: LeaveSpan[] = [],
): MonthAttendance {
  const byDate = new Map(records.map((r) => [r.date, r]));
  const holidayByDate = new Map(holidays.map((h) => [h.date, h]));
  const leaveOn = (date: string) => leave.find((l) => date >= l.start && date <= l.end)?.type;
  const days = datesOfMonth(month).map((date) =>
    classifyDay(date, byDate.get(date), policy, today, holidayByDate.get(date), leaveOn(date)),
  );
  return { month, days, summary: summarise(month, days) };
}

export function formatRate(rate: number | null): string {
  return rate === null ? "—" : `${rate.toFixed(1)}%`;
}
