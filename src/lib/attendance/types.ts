import type { MonthKey } from "@/lib/dates";

/** Status of a single calendar day for one employee. */
export type DayStatus =
  | "present" // worked, on time, full day
  | "late" // checked in after start time + grace period
  | "early_exit" // checked out before the official end time
  | "absent" // past working day with no check-in
  | "leave" // approved leave
  | "off" // weekend or holiday
  | "none"; // no record expected: future date, today before check-in, or before the employee joined

export interface WorkPolicy {
  /** First date attendance is expected (the employee's joining date) */
  trackingStart: string;
  /** minutes since midnight */
  startMinutes: number;
  endMinutes: number;
  graceMinutes: number;
}

export interface AttendanceRecord {
  date: string; // YYYY-MM-DD
  checkIn: string; // HH:MM[:SS]
  checkOut: string | null;
}

export interface Holiday {
  date: string;
  name: string;
}

export interface AttendanceDay {
  date: string;
  status: DayStatus;
  checkInMinutes: number | null;
  checkOutMinutes: number | null;
  workedMinutes: number | null;
  holidayName?: string;
  leaveType?: string;
}

export interface AttendanceSummary {
  month: MonthKey;
  workingDays: number; // working days elapsed so far in the month
  presentDays: number; // days attended (on time, late or early exit)
  absentDays: number;
  leaveDays: number;
  lateEntries: number;
  earlyExits: number;
  /** presentDays / workingDays, 0–100, or null when no working days have elapsed */
  attendanceRate: number | null;
  totalWorkedMinutes: number;
  averageWorkedMinutes: number | null;
  averageCheckInMinutes: number | null;
  averageCheckOutMinutes: number | null;
}

export interface MonthAttendance {
  month: MonthKey;
  days: AttendanceDay[];
  summary: AttendanceSummary;
}

export interface LeaveSpan {
  start: string;
  end: string;
  type: string;
}
