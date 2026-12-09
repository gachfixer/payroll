import "server-only";
import { pool } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { departmentScope } from "@/lib/auth/scope";

export interface ActionItem {
  label: string;
  count: number;
  href: string;
}

/** Work waiting on this user, shown on the dashboard and as the bell count. */
export async function actionItems(user: CurrentUser): Promise<ActionItem[]> {
  const items: ActionItem[] = [];
  if (can(user.role, "leave.approve")) {
    const scope = departmentScope(user);
    if (scope === undefined || scope.length) {
      const params: unknown[] = [user.employeeId];
      if (scope) params.push(scope);
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM leave_requests l JOIN employees e ON e.id = l.employee_id
          WHERE l.status = 'pending' AND l.employee_id IS DISTINCT FROM $1 ${scope ? "AND e.department_id = ANY($2)" : ""}`,
        params,
      );
      items.push({
        label: "Leave requests awaiting approval",
        count: rows[0].n,
        href: can(user.role, "leave.configure") ? "/leave?status=pending" : "/approvals",
      });
    }
  }
  if (can(user.role, "requests.manage")) {
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM employee_requests WHERE status = 'pending' ${user.role === "payroll" ? "AND category = 'payroll'" : ""}`,
    );
    items.push({ label: "Employee requests to handle", count: rows[0].n, href: "/requests?status=pending" });
  }
  if (can(user.role, "payroll.approve")) {
    const { rows } = await pool.query(
      "SELECT count(*)::int AS n FROM payroll_runs WHERE status = 'processed' AND processed_by IS DISTINCT FROM $1",
      [user.id],
    );
    items.push({ label: "Payroll runs awaiting approval", count: rows[0].n, href: "/approvals" });
  }
  if (can(user.role, "payroll.process")) {
    const { rows } = await pool.query(
      `SELECT count(*) FILTER (WHERE status = 'approved')::int AS approved,
              count(*) FILTER (WHERE status = 'draft')::int AS draft FROM payroll_runs`,
    );
    items.push({ label: "Approved payrolls to mark as paid", count: rows[0].approved, href: "/payroll" });
    items.push({ label: "Draft payrolls to process", count: rows[0].draft, href: "/payroll" });
  }
  return items;
}
