"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { hashPassword } from "@/lib/auth/password";
import { ROLES } from "@/lib/auth/roles";
import { destroyUserSessions } from "@/lib/auth/session";
import { pool } from "@/lib/db";
import { createUser, updateUser } from "@/lib/users/repository";
import { bool, email, int, oneOf, optInt, ValidationError } from "@/lib/validation";

const tempPassword = () => `${randomBytes(6).toString("base64url")}7a`;

export const createUserAction = formAction(async (fd) => {
  const user = await requirePermission("users.manage");
  const role = oneOf(fd, "role", ROLES, "Role");
  const employeeId = optInt(fd, "employee_id");
  if (role !== "admin" && !employeeId) throw new ValidationError("Only administrator accounts can exist without an employee record.");
  let displayName = String(fd.get("display_name") ?? "").trim();
  if (employeeId) {
    const { rows } = await pool.query("SELECT first_name || ' ' || last_name AS name FROM employees WHERE id = $1", [employeeId]);
    if (!rows[0]) throw new ValidationError("Employee not found.");
    displayName = rows[0].name;
  }
  if (!displayName) throw new ValidationError("Enter a display name.");
  const address = email(fd, "email", "Email");
  const temp = tempPassword();
  const id = await createUser({ email: address, passwordHash: await hashPassword(temp), role, employeeId, displayName });
  await audit(user.id, "user.create", "user", id, { email: address, role });
  revalidatePath("/users");
  return `Account created for ${displayName}. Temporary password: ${temp} — share it securely; they should change it under My Account.`;
});

export const updateUserAction = formAction(async (fd) => {
  const user = await requirePermission("users.manage");
  const id = int(fd, "id");
  const role = oneOf(fd, "role", ROLES, "Role");
  const active = bool(fd, "is_active");
  if (id === user.id && (role !== "admin" || !active)) throw new ValidationError("You cannot remove your own administrator access.");
  const { rows } = await pool.query("SELECT role, is_active, employee_id FROM users WHERE id = $1", [id]);
  if (!rows[0]) throw new ValidationError("User not found.");
  if (role !== "admin" && rows[0].employee_id === null) throw new ValidationError("Accounts without an employee record must stay administrators.");
  if (rows[0].role === "admin" && (role !== "admin" || !active)) {
    const { rows: admins } = await pool.query("SELECT count(*)::int AS n FROM users WHERE role = 'admin' AND is_active AND id <> $1", [id]);
    if (admins[0].n === 0) throw new ValidationError("At least one active administrator must remain.");
  }
  await updateUser(id, { role, isActive: active });
  if (!active || role !== rows[0].role) await destroyUserSessions(id);
  await audit(user.id, "user.update", "user", id, { from: { role: rows[0].role, active: rows[0].is_active }, to: { role, active } });
  revalidatePath("/users");
  return "User updated.";
});

export const resetPasswordAction = formAction(async (fd) => {
  const user = await requirePermission("users.manage");
  const id = int(fd, "id");
  const temp = tempPassword();
  await pool.query("UPDATE users SET password_hash = $2 WHERE id = $1", [id, await hashPassword(temp)]);
  await destroyUserSessions(id);
  await audit(user.id, "user.password_reset", "user", id);
  return `Password reset. Temporary password: ${temp} — share it securely.`;
});
