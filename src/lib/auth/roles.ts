export const ROLES = ["admin", "hr", "payroll", "manager", "employee"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Organisation Administrator",
  hr: "HR Manager / HR Officer",
  payroll: "Payroll Officer",
  manager: "Management / Department Head",
  employee: "Employee",
};

export const ROLE_SHORT: Record<Role, string> = {
  admin: "Administrator",
  hr: "HR",
  payroll: "Payroll",
  manager: "Management",
  employee: "Employee",
};

export type Permission =
  | "employees.view"
  | "employees.manage"
  | "org.manage"
  | "attendance.manage"
  | "leave.approve"
  | "leave.configure"
  | "requests.manage"
  | "announcements.manage"
  | "payroll.view"
  | "payroll.process"
  | "payroll.approve"
  | "payroll.configure"
  | "salaries.manage"
  | "reports.view"
  | "users.manage"
  | "audit.view";

const GRANTS: Record<Role, Permission[]> = {
  employee: [],
  manager: ["employees.view", "leave.approve", "payroll.view", "payroll.approve", "reports.view"],
  hr: [
    "employees.view",
    "employees.manage",
    "org.manage",
    "attendance.manage",
    "leave.approve",
    "leave.configure",
    "requests.manage",
    "announcements.manage",
    "reports.view",
  ],
  payroll: [
    "employees.view",
    "payroll.view",
    "payroll.process",
    "payroll.configure",
    "salaries.manage",
    "requests.manage",
    "reports.view",
  ],
  admin: [
    "employees.view",
    "employees.manage",
    "org.manage",
    "attendance.manage",
    "leave.approve",
    "leave.configure",
    "requests.manage",
    "announcements.manage",
    "payroll.view",
    "payroll.approve",
    "payroll.configure",
    "reports.view",
    "users.manage",
    "audit.view",
  ],
};

export function can(role: Role, permission: Permission): boolean {
  return GRANTS[role].includes(permission);
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
