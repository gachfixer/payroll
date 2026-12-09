import "server-only";
import { pool } from "@/lib/db";
import type { Role } from "@/lib/auth/roles";

export interface UserRow {
  id: number;
  email: string;
  role: Role;
  display_name: string;
  employee_id: number | null;
  employee_no: string | null;
  department: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export async function listUsers(f: { role?: string; search?: string } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.role) {
    params.push(f.role);
    where.push(`u.role = $${params.length}`);
  }
  if (f.search) {
    params.push(`%${f.search}%`);
    where.push(`(u.display_name || ' ' || u.email) ILIKE $${params.length}`);
  }
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role, u.display_name, u.employee_id, e.employee_no, d.name AS department,
            u.is_active, u.last_login_at, u.created_at
       FROM users u
       LEFT JOIN employees e ON e.id = u.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY u.role = 'employee', u.display_name`,
    params,
  );
  return rows as UserRow[];
}

export async function findUserForLogin(email: string) {
  const { rows } = await pool.query(
    "SELECT id, password_hash, is_active FROM users WHERE lower(email) = lower($1)",
    [email],
  );
  return (rows[0] ?? null) as { id: number; password_hash: string; is_active: boolean } | null;
}

export async function getPasswordHash(userId: number) {
  const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [userId]);
  return rows[0]?.password_hash as string | undefined;
}

export async function recordLogin(userId: number) {
  await pool.query("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
}

export async function createUser(u: { email: string; passwordHash: string; role: Role; employeeId: number | null; displayName: string }) {
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, role, employee_id, display_name) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [u.email, u.passwordHash, u.role, u.employeeId, u.displayName],
  );
  return rows[0].id as number;
}

export async function updateUser(id: number, u: { role: Role; isActive: boolean }) {
  await pool.query("UPDATE users SET role = $2, is_active = $3 WHERE id = $1", [id, u.role, u.isActive]);
}

export async function setPassword(id: number, passwordHash: string) {
  await pool.query("UPDATE users SET password_hash = $2 WHERE id = $1", [id, passwordHash]);
}

export async function employeesWithoutAccount() {
  const { rows } = await pool.query(
    `SELECT e.id, e.first_name || ' ' || e.last_name || ' (' || e.employee_no || ')' AS name, e.email
       FROM employees e LEFT JOIN users u ON u.employee_id = e.id
      WHERE u.id IS NULL AND e.status <> 'terminated' ORDER BY e.first_name`,
  );
  return rows as { id: number; name: string; email: string | null }[];
}

export async function userCountsByRole() {
  const { rows } = await pool.query(
    "SELECT role, count(*) FILTER (WHERE is_active)::int AS active, count(*)::int AS total FROM users GROUP BY role",
  );
  return rows as { role: Role; active: number; total: number }[];
}

export async function listAudit(limit = 100, offset = 0) {
  const { rows } = await pool.query(
    `SELECT a.*, u.display_name AS user_name, u.role AS user_role FROM audit_log a
       LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return rows as {
    id: number; action: string; entity: string; entity_id: string | null; details: Record<string, unknown> | null;
    created_at: string; user_name: string | null; user_role: Role | null;
  }[];
}
