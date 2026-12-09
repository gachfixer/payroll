import "server-only";
import { pool } from "@/lib/db";

export const REQUEST_CATEGORIES = ["payroll", "profile", "document", "other"] as const;
export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];
export const REQUEST_STATUSES = ["pending", "approved", "rejected", "completed", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const CATEGORY_LABELS: Record<RequestCategory, string> = {
  payroll: "Payroll Request",
  profile: "Profile Update",
  document: "Document Request",
  other: "Other Request",
};

export interface RequestRow {
  id: number;
  reference: string;
  employee_id: number;
  employee_name: string;
  employee_no: string;
  department: string | null;
  category: RequestCategory;
  subject: string;
  details: string | null;
  amount: string | null;
  status: RequestStatus;
  handler: string | null;
  handled_at: string | null;
  response: string | null;
  created_at: string;
}

export async function listRequests(f: { employeeId?: number; status?: string; categories?: RequestCategory[] } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (f.employeeId) add("r.employee_id = ?", f.employeeId);
  if (f.status) add("r.status = ?", f.status);
  if (f.categories) add("r.category = ANY(?)", f.categories);
  const { rows } = await pool.query(
    `SELECT r.*, e.first_name || ' ' || e.last_name AS employee_name, e.employee_no, d.name AS department,
            u.display_name AS handler
       FROM employee_requests r
       JOIN employees e ON e.id = r.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.id = r.handled_by
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY (r.status = 'pending') DESC, r.created_at DESC`,
    params,
  );
  return rows as RequestRow[];
}

export async function getRequest(id: number) {
  const { rows } = await pool.query("SELECT * FROM employee_requests WHERE id = $1", [id]);
  return (rows[0] ?? null) as RequestRow | null;
}

export async function createRequest(
  employeeId: number,
  category: RequestCategory,
  subject: string,
  details: string | null,
  amount: number | null,
) {
  const { rows } = await pool.query(
    `INSERT INTO employee_requests (reference, employee_id, category, subject, details, amount)
     VALUES ('REQ-' || lpad((coalesce((SELECT max(id) FROM employee_requests), 0) + 1)::text, 4, '0'), $1, $2, $3, $4, $5)
     RETURNING reference`,
    [employeeId, category, subject, details, amount],
  );
  return rows[0].reference as string;
}

export async function respondToRequest(id: number, status: RequestStatus, userId: number, response: string | null) {
  const { rowCount } = await pool.query(
    `UPDATE employee_requests SET status = $2, handled_by = $3, handled_at = now(), response = $4
      WHERE id = $1 AND status IN ('pending','approved')`,
    [id, status, userId, response],
  );
  return (rowCount ?? 0) > 0;
}

export async function cancelRequest(id: number, employeeId: number) {
  const { rowCount } = await pool.query(
    "UPDATE employee_requests SET status = 'cancelled' WHERE id = $1 AND employee_id = $2 AND status = 'pending'",
    [id, employeeId],
  );
  return (rowCount ?? 0) > 0;
}

export async function requestCounts(f: { employeeId?: number; categories?: RequestCategory[] } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.employeeId) {
    params.push(f.employeeId);
    where.push(`employee_id = $${params.length}`);
  }
  if (f.categories) {
    params.push(f.categories);
    where.push(`category = ANY($${params.length})`);
  }
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'pending')::int AS pending,
            count(*) FILTER (WHERE status IN ('approved','completed'))::int AS approved,
            count(*) FILTER (WHERE status = 'rejected')::int AS rejected
       FROM employee_requests ${where.length ? `WHERE ${where.join(" AND ")}` : ""}`,
    params,
  );
  return rows[0] as { total: number; pending: number; approved: number; rejected: number };
}
