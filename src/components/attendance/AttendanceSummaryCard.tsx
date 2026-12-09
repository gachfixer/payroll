import type { LucideIcon } from "lucide-react";

export type CardTone = "teal" | "red" | "amber" | "purple" | "blue";

const TONES: Record<CardTone, string> = {
  teal: "bg-teal-50 text-teal-600",
  red: "bg-red-50 text-red-500",
  amber: "bg-amber-50 text-amber-500",
  purple: "bg-purple-50 text-purple-600",
  blue: "bg-blue-50 text-brand",
};

interface AttendanceSummaryCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  tone: CardTone;
  valueClassName?: string;
}

export function AttendanceSummaryCard({ icon: Icon, label, value, tone, valueClassName = "text-ink" }: AttendanceSummaryCardProps) {
  return (
    <div className="flex h-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:gap-4 sm:p-4 xl:gap-3 2xl:gap-4">
      <span className={`grid size-12 shrink-0 place-items-center rounded-xl sm:size-14 xl:size-12 2xl:size-14 ${TONES[tone]}`}>
        <Icon className="size-6 sm:size-7" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium leading-snug text-slate-700 sm:text-base xl:text-[15px] 2xl:text-base">{label}</p>
        <p className={`text-2xl font-bold leading-tight sm:text-[30px] ${valueClassName}`}>{value}</p>
      </div>
    </div>
  );
}
