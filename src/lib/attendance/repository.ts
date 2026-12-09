import "server-only";
import { pool } from "@/lib/db";
import { addMonths, monthBounds, todayIso, type MonthKey } from "@/lib/dates";
import { buildMonth, classifyDay } from "./classify";
import type { AttendanceDay, AttendanceRecord, Holiday, LeaveSpan, MonthAttendance, WorkPolicy } from "./types";

export interface AttendanceSubject {
  id: number;
  policy: WorkPolicy;
}

async function loadRange(employeeId: number, start: string, end: string) {
  const [records, holidays, leave] = await Promise.all([
    pool.query<AttendanceRecord>(
      `SELECT work_date AS date, check_in::text AS "checkIn", check_out::text AS "checkOut"
         FROM attendance_records WHERE employee_id = $1 AND work_date BETWEEN $2 AND $3 ORDER BY work_date`,
      [employeeId, start, end],
    ),
    pool.query<Holiday>(`SELECT holiday_date AS date, name FROM holidays WHERE holiday_date BETWEEN $1 AND $2`, [start, end]),
    pool.query<LeaveSpan>(
      `SELECT l.start_date AS start, l.end_date AS end, t.name AS type
         FROM leave_requests l JOIN leave_types t ON t.id = l.leave_type_id
        WHERE l.employee_id = $1 AND l.status = 'approved' AND l.start_date <= $3 AND l.end_date >= $2`,
      [employeeId, start, end],
    ),
  ]);
  return { records: records.rows, holidays: holidays.rows, leave: leave.rows };
}

export async function getMonthAttendance(subject: AttendanceSubject, month: MonthKey): Promise<MonthAttendance> {
  const { start, end } = monthBounds(month);
  const { records, holidays, leave } = await loadRange(subject.id, start, end);
  return buildMonth(month, records, holidays, subject.policy, todayIso(), leave);
}

export async function getAttendanceRange(subject: AttendanceSubject, from: MonthKey, to: MonthKey): Promise<MonthAttendance[]> {
  const { records, holidays, leave } = await loadRange(subject.id, monthBounds(from).start, monthBounds(to).end);
  const today = todayIso();
  const months: MonthAttendance[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) {
    const prefix = `${m}-`;
    months.push(
      buildMonth(
        m,
        records.filter((r) => r.date.startsWith(prefix)),
        holidays.filter((h) => h.date.startsWith(prefix)),
        subject.policy,
        today,
        leave,
      ),
    );
  }
  return months;
}

export interface RegisterRow extends AttendanceDay {
  employeeId: number;
  employeeNo: string;
  name: string;
  department: string | null;
  source: string | null;
}

/** Everyone's attendance for one date (HR register / department heads). */
export async function getDailyRegister(date: string, departmentIds?: number[]): Promise<RegisterRow[]> {
  const { rows } = await pool.query(
    `SELECT e.id, e.employee_no, e.first_name || ' ' || e.last_name AS name, d.name AS department,
            e.date_joined, e.work_start::text, e.work_end::text, e.late_grace_minutes,
            a.check_in::text AS check_in, a.check_out::text AS check_out, a.source,
            h.name AS holiday, t.name AS leave_type
       FROM employees e
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN attendance_records a ON a.employee_id = e.id AND a.work_date = $1
       LEFT JOIN holidays h ON h.holiday_date = $1
       LEFT JOIN leave_requests l ON l.employee_id = e.id AND l.status = 'approved' AND $1 BETWEEN l.start_date AND l.end_date
       LEFT JOIN leave_types t ON t.id = l.leave_type_id
      WHERE e.date_joined <= $1 AND (e.termination_date IS NULL OR e.termination_date >= $1)
        ${departmentIds ? "AND e.department_id = ANY($2)" : ""}
      ORDER BY d.name, e.first_name`,
    departmentIds ? [date, departmentIds] : [date],
  );
  const today = todayIso();
  return rows.map((r) => {
    const [sh, sm] = r.work_start.split(":").map(Number);
    const [eh, em] = r.work_end.split(":").map(Number);
    const day = classifyDay(
      date,
      r.check_in ? { date, checkIn: r.check_in, checkOut: r.check_out } : undefined,
      { trackingStart: r.date_joined, startMinutes: sh * 60 + sm, endMinutes: eh * 60 + em, graceMinutes: r.late_grace_minutes },
      today,
      r.holiday ? { date, name: r.holiday } : undefined,
      r.leave_type ?? undefined,
    );
    return { ...day, employeeId: r.id, employeeNo: r.employee_no, name: r.name, department: r.department, source: r.source };
  });
}

export async function upsertAttendance(
  employeeId: number,
  date: string,
  checkIn: string,
  checkOut: string | null,
  userId: number,
  notes: string | null,
) {
  await pool.query(
    `INSERT INTO attendance_records (employee_id, work_date, check_in, check_out, source, notes, recorded_by)
     VALUES ($1, $2, $3, $4, 'manual', $5, $6)
     ON CONFLICT (employee_id, work_date) DO UPDATE
       SET check_in = EXCLUDED.check_in, check_out = EXCLUDED.check_out, source = 'manual',
           notes = EXCLUDED.notes, recorded_by = EXCLUDED.recorded_by`,
    [employeeId, date, checkIn, checkOut, notes, userId],
  );
}

export async function deleteAttendance(employeeId: number, date: string) {
  await pool.query("DELETE FROM attendance_records WHERE employee_id = $1 AND work_date = $2", [employeeId, date]);
}

/** Organisation-wide attendance rate for a month (dashboards / reports). */
export async function organisationAttendanceToday(departmentIds?: number[]) {
  const rows = await getDailyRegister(todayIso(), departmentIds);
  const expected = rows.filter((r) => r.status !== "off" && r.status !== "leave");
  return {
    expected: expected.length,
    present: rows.filter((r) => r.checkInMinutes !== null).length,
    late: rows.filter((r) => r.status === "late").length,
    onLeave: rows.filter((r) => r.status === "leave").length,
    isWorkingDay: rows.some((r) => r.status !== "off"),
  };
}
