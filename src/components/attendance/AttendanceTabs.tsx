import Link from "next/link";
import { CalendarDays, ChartLine, Clock } from "lucide-react";
import type { MonthKey } from "@/lib/dates";
import { attendanceHref, type AttendanceTab } from "./links";

const TABS: { id: AttendanceTab; label: string; icon: typeof CalendarDays }[] = [
  { id: "attendance", label: "Attendance", icon: CalendarDays },
  { id: "summary", label: "Attendance Summary", icon: ChartLine },
  { id: "trend", label: "Attendance Trend", icon: Clock },
];

export function AttendanceTabs({ active, month }: { active: AttendanceTab; month: MonthKey }) {
  return (
    <nav aria-label="Attendance views" className="grid grid-cols-3 gap-2 sm:gap-3">
      {TABS.map(({ id, label, icon: Icon }) => {
        const selected = id === active;
        return (
          <Link
            key={id}
            href={attendanceHref(month, id)}
            scroll={false}
            aria-current={selected ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 sm:flex-row sm:py-2.5 text-center text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:gap-3 sm:text-base ${
              selected
                ? "bg-brand text-white shadow-md shadow-brand/25"
                : "border border-slate-200 bg-white text-ink shadow-sm hover:border-brand/40 hover:bg-blue-50/60"
            }`}
          >
            <Icon className={`size-5 shrink-0 sm:size-6 ${selected ? "" : "text-brand"}`} aria-hidden />
            <span className="leading-tight">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
