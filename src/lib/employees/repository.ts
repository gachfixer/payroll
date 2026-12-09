import "server-only";
import { pool } from "@/lib/db";
import { timeToMinutes } from "@/lib/dates";
import type { WorkPolicy } from "@/lib/attendance/types";

export const EMPLOYMENT_TYPES = ["permanent", "contract", "casual", "intern"] as const;
export const EMPLOYEE_STATUSES = ["active", "on_leave", "suspended", "terminated"] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export interface EmployeeListItem {
  id: number;
  employee_no: string;
  name: string;
  email: string | null;
  phone: string | null;
  department: string | null;
  department_id: number | null;
  position: string | null;
  branch: string | null;
  employment_type: string;
  status: EmployeeStatus;
  date_joined: string;
  basic_salary: string;
}

export interface EmployeeFilters {
  search?: string;
  departmentId?: number;
  branchId?: number;
  status?: string;
  type?: string;
  /** Restrict to these departments (department heads). */
  departmentIds?: number[];
}

export async function listEmployees(f: EmployeeFilters = {}): Promise<EmployeeListItem[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (f.search) add("(e.first_name || ' ' || e.last_name || ' ' || e.employee_no || ' ' || coalesce(p.title,'')) ILIKE ?", `%${f.search}%`);
  if (f.departmentId) add("e.department_id = ?", f.departmentId);
  if (f.branchId) add("e.branch_id = ?", f.branchId);
  if (f.status) add("e.status = ?", f.status);
  else where.push("e.status <> 'terminated'");
  if (f.type) add("e.employment_type = ?", f.type);
  if (f.departmentIds) add("e.department_id = ANY(?)", f.departmentIds);
  const { rows } = await pool.query(
    `SELECT e.id, e.employee_no, e.first_name || ' ' || e.last_name AS name, e.email, e.phone, d.name AS department,
            e.department_id, p.title AS position, b.name AS branch, e.employment_type, e.status, e.date_joined, e.basic_salary
       FROM employees e
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       LEFT JOIN branches b ON b.id = e.branch_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY e.first_name, e.last_name`,
    params,
  );
  return rows;
}

export interface EmployeeRecord {
  id: number;
  employee_no: string;
  first_name: string;
  last_name: string;
  gender: string | null;
  date_of_birth: string | null;
  national_id: string | null;
  kra_pin: string | null;
  nssf_no: string | null;
  shif_no: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  next_of_kin_name: string | null;
  next_of_kin_phone: string | null;
  branch_id: number | null;
  department_id: number | null;
  position_id: number | null;
  branch: string | null;
  department: string | null;
  position: string | null;
  employment_type: string;
  status: EmployeeStatus;
  date_joined: string;
  contract_end_date: string | null;
  termination_date: string | null;
  basic_salary: string;
  payment_method: string;
  bank_name: string | null;
  bank_branch: string | null;
  bank_account: string | null;
  mpesa_phone: string | null;
  work_start: string;
  work_end: string;
  late_grace_minutes: number;
  user_id: number | null;
  user_email: string | null;
  user_role: string | null;
  user_active: boolean | null;
}

export async function getEmployee(id: number): Promise<EmployeeRecord | null> {
  const { rows } = await pool.query(
    `SELECT e.*, e.work_start::text, e.work_end::text, b.name AS branch, d.name AS department, p.title AS position,
            u.id AS user_id, u.email AS user_email, u.role AS user_role, u.is_active AS user_active
       FROM employees e
       LEFT JOIN branches b ON b.id = e.branch_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       LEFT JOIN users u ON u.employee_id = e.id
      WHERE e.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export function workPolicy(e: Pick<EmployeeRecord, "work_start" | "work_end" | "late_grace_minutes" | "date_joined">): WorkPolicy {
  return {
    trackingStart: e.date_joined,
    startMinutes: timeToMinutes(e.work_start),
    endMinutes: timeToMinutes(e.work_end),
    graceMinutes: e.late_grace_minutes,
  };
}

export interface EmployeeInput {
  employee_no: string;
  first_name: string;
  last_name: string;
  gender: string | null;
  date_of_birth: string | null;
  national_id: string | null;
  kra_pin: string | null;
  nssf_no: string | null;
  shif_no: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  next_of_kin_name: string | null;
  next_of_kin_phone: string | null;
  branch_id: number | null;
  department_id: number | null;
  position_id: number | null;
  employment_type: string;
  status: string;
  date_joined: string;
  contract_end_date: string | null;
  termination_date: string | null;
  payment_method: string;
  bank_name: string | null;
  bank_branch: string | null;
  bank_account: string | null;
  mpesa_phone: string | null;
}

const COLUMNS: (keyof EmployeeInput)[] = [
  "employee_no", "first_name", "last_name", "gender", "date_of_birth", "national_id", "kra_pin", "nssf_no", "shif_no",
  "email", "phone", "address", "next_of_kin_name", "next_of_kin_phone", "branch_id", "department_id", "position_id",
  "employment_type", "status", "date_joined", "contract_end_date", "termination_date", "payment_method", "bank_name",
  "bank_branch", "bank_account", "mpesa_phone",
];

export async function createEmployee(input: EmployeeInput, basicSalary: number): Promise<number> {
  const cols = [...COLUMNS, "basic_salary"];
  const values = [...COLUMNS.map((c) => input[c]), basicSalary];
  const { rows } = await pool.query(
    `INSERT INTO employees (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
    values,
  );
  return rows[0].id;
}

export async function updateEmployee(id: number, input: EmployeeInput) {
  await pool.query(
    `UPDATE employees SET ${COLUMNS.map((c, i) => `${c} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`,
    [id, ...COLUMNS.map((c) => input[c])],
  );
}

export async function nextEmployeeNo(): Promise<string> {
  const { rows } = await pool.query(
    "SELECT coalesce(max(substring(employee_no from 'EMP-(\\d+)')::int), 0) + 1 AS n FROM employees",
  );
  return `EMP-${String(rows[0].n).padStart(4, "0")}`;
}

export async function employeeStats(departmentIds?: number[]) {
  const scope = departmentIds ? "AND department_id = ANY($1)" : "";
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE status <> 'terminated')::int AS total,
            count(*) FILTER (WHERE status = 'active')::int AS active,
            count(*) FILTER (WHERE status = 'on_leave')::int AS on_leave,
            count(*) FILTER (WHERE status <> 'terminated' AND employment_type = 'contract')::int AS contract,
            count(*) FILTER (WHERE status IN ('suspended','terminated'))::int AS inactive,
            count(*) FILTER (WHERE status <> 'terminated' AND contract_end_date <= current_date + 90)::int AS contracts_expiring,
            count(*) FILTER (WHERE date_joined >= date_trunc('year', current_date))::int AS new_this_year
       FROM employees WHERE true ${scope}`,
    departmentIds ? [departmentIds] : [],
  );
  return rows[0] as Record<"total" | "active" | "on_leave" | "contract" | "inactive" | "contracts_expiring" | "new_this_year", number>;
}

export async function headcountByDepartment() {
  const { rows } = await pool.query(
    `SELECT d.name, count(e.id)::int AS count FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id AND e.status <> 'terminated'
      GROUP BY d.id ORDER BY count DESC, d.name`,
  );
  return rows as { name: string; count: number }[];
}
