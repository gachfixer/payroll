import "server-only";
import { pool } from "@/lib/db";
import { countWorkingDays } from "@/lib/payroll/period";

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface LeaveType {
  id: number;
  name: string;
  days_per_year: number;
  is_paid: boolean;
  is_active: boolean;
}

export async function listLeaveTypes(activeOnly = false): Promise<LeaveType[]> {
  const { rows } = await pool.query(`SELECT * FROM leave_types ${activeOnly ? "WHERE is_active" : ""} ORDER BY id`);
  return rows;
}

export interface LeaveBalance extends LeaveType {
  taken: number;
  pending: number;
  available: number;
}

export async function leaveBalances(employeeId: number, year: number): Promise<LeaveBalance[]> {
  const { rows } = await pool.query(
    `SELECT t.*, coalesce(sum(l.days) FILTER (WHERE l.status = 'approved'), 0)::float AS taken,
            coalesce(sum(l.days) FILTER (WHERE l.status = 'pending'), 0)::float AS pending
       FROM leave_types t
       LEFT JOIN leave_requests l ON l.leave_type_id = t.id AND l.employee_id = $1
            AND extract(year FROM l.start_date) = $2
      WHERE t.is_active
      GROUP BY t.id ORDER BY t.id`,
    [employeeId, year],
  );
  return rows.map((r) => ({ ...r, available: Math.max(0, r.days_per_year - r.taken) }));
}

export interface LeaveRequestRow {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_no: string;
  department: string | null;
  department_id: number | null;
  leave_type: string;
  leave_type_id: number;
  start_date: string;
  end_date: string;
  days: string;
  reason: string | null;
  status: LeaveStatus;
  reviewer: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export async function listLeaveRequests(
  f: { employeeId?: number; status?: string; departmentIds?: number[]; year?: number } = {},
): Promise<LeaveRequestRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (f.employeeId) add("l.employee_id = ?", f.employeeId);
  if (f.status) add("l.status = ?", f.status);
  if (f.departmentIds) add("e.department_id = ANY(?)", f.departmentIds);
  if (f.year) add("extract(year FROM l.start_date) = ?", f.year);
  const { rows } = await pool.query(
    `SELECT l.*, e.first_name || ' ' || e.last_name AS employee_name, e.employee_no, d.name AS department, e.department_id,
            t.name AS leave_type, u.display_name AS reviewer
       FROM leave_requests l
       JOIN employees e ON e.id = l.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       JOIN leave_types t ON t.id = l.leave_type_id
       LEFT JOIN users u ON u.id = l.reviewed_by
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY (l.status = 'pending') DESC, l.start_date DESC`,
    params,
  );
  return rows;
}

export async function getLeaveRequest(id: number) {
  const { rows } = await pool.query(
    `SELECT l.*, e.department_id FROM leave_requests l JOIN employees e ON e.id = l.employee_id WHERE l.id = $1`,
    [id],
  );
  return (rows[0] ?? null) as (LeaveRequestRow & { department_id: number | null }) | null;
}

async function holidaySet(start: string, end: string) {
  const { rows } = await pool.query<{ d: string }>(
    "SELECT holiday_date AS d FROM holidays WHERE holiday_date BETWEEN $1 AND $2",
    [start, end],
  );
  return new Set(rows.map((r) => r.d));
}

export async function workingDaysBetween(start: string, end: string) {
  return countWorkingDays(start, end, await holidaySet(start, end));
}

export async function hasOverlappingLeave(employeeId: number, start: string, end: string) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM leave_requests WHERE employee_id = $1 AND status IN ('pending','approved')
       AND start_date <= $3 AND end_date >= $2`,
    [employeeId, start, end],
  );
  return (rowCount ?? 0) > 0;
}

export async function createLeaveRequest(
  employeeId: number,
  typeId: number,
  start: string,
  end: string,
  days: number,
  reason: string | null,
) {
  const { rows } = await pool.query(
    `INSERT INTO leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [employeeId, typeId, start, end, days, reason],
  );
  return rows[0].id as number;
}

export async function decideLeave(id: number, status: "approved" | "rejected", userId: number, note: string | null) {
  const { rowCount } = await pool.query(
    `UPDATE leave_requests SET status = $2, reviewed_by = $3, reviewed_at = now(), review_note = $4
      WHERE id = $1 AND status = 'pending'`,
    [id, status, userId, note],
  );
  return (rowCount ?? 0) > 0;
}

export async function cancelLeave(id: number, employeeId: number) {
  const { rowCount } = await pool.query(
    `UPDATE leave_requests SET status = 'cancelled' WHERE id = $1 AND employee_id = $2 AND status = 'pending'`,
    [id, employeeId],
  );
  return (rowCount ?? 0) > 0;
}

export async function saveLeaveType(id: number | null, name: string, days: number, paid: boolean, active: boolean) {
  if (id)
    await pool.query("UPDATE leave_types SET name=$2, days_per_year=$3, is_paid=$4, is_active=$5 WHERE id=$1", [
      id,
      name,
      days,
      paid,
      active,
    ]);
  else
    await pool.query("INSERT INTO leave_types (name, days_per_year, is_paid, is_active) VALUES ($1,$2,$3,$4)", [
      name,
      days,
      paid,
      active,
    ]);
}

export async function leaveCounts(departmentIds?: number[]) {
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE l.status = 'pending')::int AS pending,
            count(*) FILTER (WHERE l.status = 'approved' AND current_date BETWEEN l.start_date AND l.end_date)::int AS on_leave_today,
            count(*) FILTER (WHERE l.status = 'approved' AND extract(year FROM l.start_date) = extract(year FROM current_date))::int AS approved_this_year,
            count(*) FILTER (WHERE l.status = 'rejected' AND extract(year FROM l.start_date) = extract(year FROM current_date))::int AS rejected_this_year
       FROM leave_requests l JOIN employees e ON e.id = l.employee_id
      ${departmentIds ? "WHERE e.department_id = ANY($1)" : ""}`,
    departmentIds ? [departmentIds] : [],
  );
  return rows[0] as { pending: number; on_leave_today: number; approved_this_year: number; rejected_this_year: number };
}
