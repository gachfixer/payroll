import "server-only";
import { can } from "./roles";
import type { CurrentUser } from "./current";

/**
 * Departments whose people this user may act on, or undefined for organisation-wide access.
 * HR, payroll and administrators see everyone; department heads see the departments they head.
 */
export function departmentScope(user: CurrentUser): number[] | undefined {
  if (user.role === "hr" || user.role === "admin" || user.role === "payroll") return undefined;
  return user.headOfDepartmentIds;
}

export function canApproveLeaveFor(user: CurrentUser, departmentId: number | null, employeeId: number): boolean {
  if (!can(user.role, "leave.approve")) return false;
  if (employeeId === user.employeeId) return false; // nobody approves their own leave
  const scope = departmentScope(user);
  return scope === undefined || (departmentId !== null && scope.includes(departmentId));
}
