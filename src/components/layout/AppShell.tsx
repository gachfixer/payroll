"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { Role } from "@/lib/auth/roles";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import { usePersistedFlag } from "./use-persisted-flag";

interface AppShellProps {
  organisation: string;
  user: { name: string; initials: string; email: string; role: Role; roleLabel: string; hasEmployee: boolean };
  alerts: number;
  today: string;
  children: ReactNode;
}

export function AppShell({ organisation, user, alerts, today, children }: AppShellProps) {
  const [collapsed, setCollapsed] = usePersistedFlag("eazyhr.sidebarCollapsed");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const sidebarProps = { role: user.role, hasEmployee: user.hasEmployee };
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-navy"
      >
        Skip to content
      </a>
      <div className="print:hidden">
        <AppHeader organisation={organisation} user={user} alerts={alerts} onOpenMenu={() => setDrawerOpen(true)} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
          <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-wide text-slate-600 sm:text-sm">
            Logged in experience
            <span className="rounded-full border border-slate-300 px-3 py-1 text-[13px] font-semibold normal-case tracking-normal text-ink">
              {user.roleLabel}
            </span>
          </p>
          <span className="rounded-md bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 sm:text-sm">{today}</span>
        </div>
      </div>

      <div className="flex flex-1">
        <aside className="sticky top-0 hidden h-dvh shrink-0 lg:block print:hidden">
          <AppSidebar {...sidebarProps} variant="desktop" collapsed={collapsed} onToggleCollapsed={() => setCollapsed(!collapsed)} />
        </aside>

        <div className={`fixed inset-0 z-40 lg:hidden ${drawerOpen ? "" : "pointer-events-none"}`} aria-hidden={!drawerOpen}>
          <div
            className={`absolute inset-0 bg-slate-900/50 transition-opacity ${drawerOpen ? "opacity-100" : "opacity-0"}`}
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            inert={!drawerOpen}
            className={`absolute inset-y-0 left-0 shadow-2xl transition-transform duration-200 ${drawerOpen ? "translate-x-0" : "-translate-x-full"}`}
          >
            <AppSidebar {...sidebarProps} variant="drawer" collapsed={false} onToggleCollapsed={() => {}} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>

        <main id="main-content" className="min-w-0 flex-1 bg-surface">
          {children}
        </main>
      </div>
    </div>
  );
}
