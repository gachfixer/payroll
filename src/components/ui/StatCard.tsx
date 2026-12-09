import Link from "next/link";
import type { LucideIcon } from "lucide-react";

const TONES = {
  blue: "bg-blue-50 text-brand",
  teal: "bg-teal-50 text-teal-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-500",
  amber: "bg-amber-50 text-amber-500",
  purple: "bg-purple-50 text-purple-600",
  slate: "bg-slate-100 text-slate-600",
} as const;

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  sub?: string;
  tone?: keyof typeof TONES;
  href?: string;
}

export function StatCard({ icon: Icon, label, value, sub, tone = "blue", href }: StatCardProps) {
  const body = (
    <>
      <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
        <Icon className="size-6" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium leading-snug text-slate-600">{label}</p>
        <p className="text-2xl font-bold leading-tight text-ink">{value}</p>
        {sub && <p className="truncate text-xs text-muted">{sub}</p>}
      </div>
    </>
  );
  const cls =
    "flex h-full items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
