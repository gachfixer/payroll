import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export interface TabLink {
  href: string;
  label: string;
  icon?: LucideIcon;
  active: boolean;
  count?: number;
}

export function TabLinks({ tabs, label }: { tabs: TabLink[]; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map(({ href, label, icon: Icon, active, count }) => (
        <Link
          key={href}
          href={href}
          scroll={false}
          aria-current={active ? "page" : undefined}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:text-[15px] ${
            active
              ? "bg-brand text-white shadow-md shadow-brand/25"
              : "border border-slate-200 bg-white text-ink shadow-sm hover:border-brand/40 hover:bg-blue-50/60"
          }`}
        >
          {Icon && <Icon className={`size-5 ${active ? "" : "text-brand"}`} aria-hidden />}
          {label}
          {count !== undefined && (
            <span className={`rounded-full px-2 text-xs ${active ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
