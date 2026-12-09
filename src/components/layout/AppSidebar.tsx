"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import type { Role } from "@/lib/auth/roles";
import { accountNav, navFor, signOutItem, type NavItem } from "./navigation";

interface AppSidebarProps {
  role: Role;
  hasEmployee: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  variant: "desktop" | "drawer";
  onNavigate?: () => void;
}

const ALL_HREFS = (role: Role, hasEmployee: boolean) =>
  [...navFor(role, hasEmployee).flatMap((s) => s.items), ...accountNav].map((i) => i.href);

export function AppSidebar({ role, hasEmployee, collapsed, onToggleCollapsed, variant, onNavigate }: AppSidebarProps) {
  const pathname = usePathname();
  const compact = variant === "desktop" && collapsed;
  const sections = navFor(role, hasEmployee);
  // Longest matching href wins, so /payroll/salaries does not also light up /payroll.
  const activeHref = ALL_HREFS(role, hasEmployee)
    .filter((h) => pathname === h || pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0];

  const itemClass = (active: boolean) =>
    `group flex w-full items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-[16px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
      compact ? "justify-center px-0" : ""
    } ${
      active
        ? "bg-gradient-to-r from-[#3466a3] to-[#2c5a8f] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
        : "text-white/90 hover:bg-white/10 hover:text-white"
    }`;

  const renderItem = (item: NavItem) => {
    const active = item.href === activeHref;
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          title={compact ? item.label : undefined}
          aria-label={compact ? item.label : undefined}
          className={itemClass(active)}
        >
          <Icon className="size-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
          {!compact && <span className="truncate">{item.label}</span>}
        </Link>
      </li>
    );
  };

  const SignOutIcon = signOutItem.icon;
  return (
    <nav
      aria-label="Main navigation"
      className={`flex h-full flex-col bg-sidebar text-white transition-[width] duration-200 ${
        variant === "drawer" ? "w-72" : compact ? "w-20" : "w-72"
      }`}
    >
      <div className={`flex items-center px-5 pb-1 pt-5 ${compact ? "justify-center px-0" : "justify-between"}`}>
        {!compact && <span className="text-[14px] font-semibold tracking-wide text-white/90">NAVIGATION</span>}
        {variant === "desktop" ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            aria-label="Close navigation menu"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-6">
        {sections.map((section) => (
          <div key={section.title}>
            {compact ? (
              <hr className="mx-3 my-3 border-white/15" />
            ) : (
              <p className="px-2 pb-2 pt-4 text-[13px] font-semibold uppercase tracking-wide text-white/70">{section.title}</p>
            )}
            <ul className="space-y-1">{section.items.map(renderItem)}</ul>
          </div>
        ))}
        <hr className="mx-2 my-4 border-white/25" />
        <ul className="space-y-1">
          {accountNav.map(renderItem)}
          <li>
            <form action={logout}>
              <button
                type="submit"
                title={compact ? signOutItem.label : undefined}
                aria-label={compact ? signOutItem.label : undefined}
                className={itemClass(false)}
              >
                <SignOutIcon className="size-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
                {!compact && <span>{signOutItem.label}</span>}
              </button>
            </form>
          </li>
        </ul>
      </div>
    </nav>
  );
}
