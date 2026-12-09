"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, CircleUserRound, GraduationCap, LogOut, Menu } from "lucide-react";
import { logout } from "@/lib/auth/actions";

interface AppHeaderProps {
  organisation: string;
  user: { name: string; initials: string; roleLabel: string; email: string };
  alerts: number;
  onOpenMenu: () => void;
}

export function AppHeader({ organisation, user, alerts, onOpenMenu }: AppHeaderProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <header className="bg-gradient-to-r from-navy to-[#1a3a66] text-white">
      <div className="flex h-16 items-center gap-2.5 px-3 sm:h-[76px] sm:gap-3 sm:px-6">
        <button
          type="button"
          onClick={onOpenMenu}
          className="-ml-1 rounded-lg p-2 text-white/90 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="size-6" />
        </button>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-white">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-navy shadow-sm sm:size-12">
            <GraduationCap className="size-6 sm:size-7" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-bold leading-tight min-[400px]:text-lg sm:text-2xl">Eazy HR &amp; Payroll</span>
            <span className="block truncate text-xs text-white/85 sm:text-[15px]">{organisation}</span>
          </span>
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
          <Link
            href="/dashboard#action-items"
            className="relative rounded-full p-2 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
            aria-label={alerts ? `${alerts} items need your attention` : "No items need your attention"}
          >
            <Bell className="size-6" />
            {alerts > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold ring-2 ring-navy">
                {alerts > 99 ? "99+" : alerts}
              </span>
            )}
          </Link>
          <div ref={ref} className="relative">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-full p-0.5 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white sm:pr-2"
            >
              <span className="grid size-10 place-items-center rounded-full bg-white text-base font-semibold text-navy sm:size-11 sm:text-lg">
                {user.initials}
              </span>
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-sm font-semibold">{user.name}</span>
                <span className="block text-xs text-white/75">{user.roleLabel}</span>
              </span>
              <ChevronDown className="hidden size-4 md:block" aria-hidden />
            </button>
            {open && (
              <div role="menu" className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white text-ink shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="font-semibold">{user.name}</p>
                  <p className="truncate text-sm text-muted">{user.email}</p>
                  <p className="mt-1 text-xs font-semibold text-brand">{user.roleLabel}</p>
                </div>
                <Link role="menuitem" href="/my-account" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-50">
                  <CircleUserRound className="size-4" aria-hidden /> My Account
                </Link>
                <form action={logout}>
                  <button role="menuitem" type="submit" className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50">
                    <LogOut className="size-4" aria-hidden /> Sign Out
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
