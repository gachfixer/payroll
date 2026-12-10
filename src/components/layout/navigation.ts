import {
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  CalendarRange,
  CircleUserRound,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Inbox,
  LayoutGrid,
  LogOut,
  Megaphone,
  MessagesSquare,
  ScrollText,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { can, type Permission, type Role } from "@/lib/auth/roles";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

type Rule = { perm?: Permission; any?: Permission[]; self?: boolean; roles?: Role[] };
type RuledItem = NavItem & Rule;

const SECTIONS: { title: string; items: RuledItem[] }[] = [
  {
    title: "My Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
      { label: "My Profile", href: "/my-profile", icon: UserRound, self: true },
      { label: "My Attendance", href: "/my-attendance", icon: CalendarCheck, self: true },
      { label: "My Leave", href: "/my-leave", icon: CalendarDays, self: true },
      { label: "Payslip & P9", href: "/payslip-p9", icon: FileText, self: true },
      { label: "My Requests", href: "/my-requests", icon: ClipboardList, self: true },
      { label: "Communication", href: "/communication", icon: MessagesSquare },
    ],
  },
  {
    title: "People",
    items: [
      { label: "Employees", href: "/employees", icon: Users, perm: "employees.view" },
      { label: "Organisation", href: "/organisation", icon: Building2, perm: "org.manage" },
      { label: "Public Holidays", href: "/holidays", icon: CalendarHeart, perm: "org.manage" },
      { label: "Attendance Register", href: "/attendance", icon: CalendarRange, perm: "attendance.manage" },
      { label: "Leave Management", href: "/leave", icon: CalendarDays, perm: "leave.configure" },
      { label: "Approvals", href: "/approvals", icon: ClipboardCheck, roles: ["manager", "admin"] },
      { label: "Employee Requests", href: "/requests", icon: Inbox, perm: "requests.manage" },
      { label: "Announcements", href: "/announcements", icon: Megaphone, perm: "announcements.manage" },
    ],
  },
  {
    title: "Payroll",
    items: [
      { label: "Payroll Runs", href: "/payroll", icon: Wallet, perm: "payroll.view" },
      { label: "Salary Structures", href: "/payroll/salaries", icon: WalletCards, perm: "salaries.manage" },
      { label: "Payroll Settings", href: "/payroll/settings", icon: Settings2, perm: "payroll.configure" },
      { label: "Reports", href: "/reports", icon: BarChart3, perm: "reports.view" },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Users & Roles", href: "/users", icon: ShieldCheck, perm: "users.manage" },
      { label: "Audit Log", href: "/audit-log", icon: ScrollText, perm: "audit.view" },
    ],
  },
];

export const accountNav: NavItem[] = [{ label: "My Account", href: "/my-account", icon: CircleUserRound }];
export const signOutItem = { label: "Sign Out", icon: LogOut };

function allowed(item: Rule, role: Role, hasEmployee: boolean) {
  if (item.self && !hasEmployee) return false;
  if (item.roles && !item.roles.includes(role)) return false;
  if (item.perm && !can(role, item.perm)) return false;
  if (item.any && !item.any.some((p) => can(role, p))) return false;
  return true;
}

/** Navigation visible to a role. Employees only ever see their own workspace. */
export function navFor(role: Role, hasEmployee: boolean): NavSection[] {
  return SECTIONS.map((s) => ({ title: s.title, items: s.items.filter((i) => allowed(i, role, hasEmployee)) })).filter(
    (s) => s.items.length > 0,
  );
}
