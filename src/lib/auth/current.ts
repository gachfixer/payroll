import "server-only";
import { cache } from "react";
import { redirect, forbidden } from "next/navigation";
import { pool } from "@/lib/db";
import { initials } from "@/lib/format";
import { can, type Permission, type Role } from "./roles";
import { readSessionUserId } from "./session";

export interface CurrentUser {
  id: number;
  email: string;
  role: Role;
  name: string;
  initials: string;
  employeeId: number | null;
  /** Departments this user heads (for department-scoped approvals). */
  headOfDepartmentIds: number[];
}

/** The signed-in user, or a redirect to /login. Cached for the duration of one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const userId = await readSessionUserId();
  if (!userId) redirect("/login");
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role, u.display_name, u.employee_id, u.is_active,
            COALESCE(array_agg(d.id) FILTER (WHERE d.id IS NOT NULL), '{}') AS heads
       FROM users u
       LEFT JOIN departments d ON d.head_employee_id = u.employee_id AND u.employee_id IS NOT NULL
      WHERE u.id = $1
      GROUP BY u.id`,
    [userId],
  );
  const u = rows[0];
  if (!u || !u.is_active) redirect("/login");
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    name: u.display_name,
    initials: initials(u.display_name),
    employeeId: u.employee_id,
    headOfDepartmentIds: u.heads,
  };
});

/** Require a permission; renders the 403 page otherwise. */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!can(user.role, permission)) forbidden();
  return user;
}

/** Require the signed-in user to have an employee record (self-service pages). */
export async function requireEmployee(): Promise<CurrentUser & { employeeId: number }> {
  const user = await getCurrentUser();
  if (user.employeeId === null) forbidden();
  return user as CurrentUser & { employeeId: number };
}
