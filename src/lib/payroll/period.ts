// Pure helpers for payroll periods. Dates are ISO strings ("YYYY-MM-DD"); periods are "YYYY-MM".
import { calculatePay, type PayItem, type PayResult, type StatutorySettings } from "./calc.ts";

const pad = (n: number) => String(n).padStart(2, "0");
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function periodBounds(period: string) {
  const [y, m] = period.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(days)}`, days };
}

/** Calendar days in the period the employee was employed (joiners and leavers are prorated). */
export function daysPayable(period: string, dateJoined: string, terminationDate: string | null) {
  const { start, end } = periodBounds(period);
  const from = dateJoined > start ? dateJoined : start;
  const to = terminationDate && terminationDate < end ? terminationDate : end;
  if (from > to) return 0;
  return Math.round((utc(to).getTime() - utc(from).getTime()) / 86_400_000) + 1;
}

/** Monday–Friday dates in [start, end] that are not holidays. */
export function workingDays(start: string, end: string, holidays: Set<string>): string[] {
  const out: string[] = [];
  for (let d = utc(start); d <= utc(end); d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.getUTCDay();
    const s = iso(d);
    if (day !== 0 && day !== 6 && !holidays.has(s)) out.push(s);
  }
  return out;
}

export function countWorkingDays(start: string, end: string, holidays: Set<string>) {
  return workingDays(start, end, holidays).length;
}

export interface EmployeePayData {
  basicSalary: number;
  dateJoined: string;
  terminationDate: string | null;
  earnings: PayItem[]; // recurring (prorated)
  oneOffEarnings?: PayItem[]; // this period only
  deductions: PayItem[];
  unpaidLeave: { start: string; end: string }[];
}

/** Everything needed to compute one employee's pay for a period. Returns null if not employed. */
export function computePeriodPay(
  period: string,
  data: EmployeePayData,
  settings: StatutorySettings,
  holidays: Set<string>,
): (PayResult & { daysPayable: number; daysInPeriod: number }) | null {
  const { start, end, days } = periodBounds(period);
  const payable = daysPayable(period, data.dateJoined, data.terminationDate);
  if (payable <= 0) return null;
  let unpaidLeaveDays = 0;
  for (const l of data.unpaidLeave) {
    const s = l.start > start ? l.start : start;
    const e = l.end < end ? l.end : end;
    if (s <= e) unpaidLeaveDays += countWorkingDays(s, e, holidays);
  }
  const result = calculatePay(
    {
      basicSalary: data.basicSalary,
      daysPayable: payable,
      daysInPeriod: days,
      unpaidLeaveDays,
      workingDaysInPeriod: countWorkingDays(start, end, holidays),
      earnings: data.earnings,
      oneOffEarnings: data.oneOffEarnings,
      deductions: data.deductions,
    },
    settings,
  );
  return { ...result, daysPayable: payable, daysInPeriod: days };
}
