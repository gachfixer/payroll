import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AttendanceDay } from "@/lib/attendance/types";
import { formatClock, formatDayLong, formatMonth, monthGrid, type MonthKey } from "@/lib/dates";
import { Card } from "@/components/ui/Card";
import { STATUS_STYLES } from "./status";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface AttendanceCalendarProps {
  month: MonthKey;
  days: AttendanceDay[];
  today: string;
  prevHref: string;
  nextHref: string;
}

function describe(day: AttendanceDay): string {
  const status = day.holidayName ?? (day.status === "leave" ? `On ${day.leaveType}` : STATUS_STYLES[day.status].label);
  const times =
    day.checkInMinutes !== null
      ? ` · In ${formatClock(day.checkInMinutes)}${day.checkOutMinutes !== null ? `, out ${formatClock(day.checkOutMinutes)}` : ""}`
      : "";
  return `${formatDayLong(day.date)}: ${day.status === "none" ? "No record" : status}${times}`;
}

export function AttendanceCalendar({ month, days, today, prevHref, nextHref }: AttendanceCalendarProps) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const cells = monthGrid(month);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const navBtn =
    "grid size-10 place-items-center rounded-full text-brand hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-brand";

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <Link href={prevHref} scroll={false} className={navBtn} aria-label="Previous month">
          <ChevronLeft className="size-6" />
        </Link>
        <h2 className="text-xl font-bold text-ink" aria-live="polite">
          {formatMonth(month)}
        </h2>
        <Link href={nextHref} scroll={false} className={navBtn} aria-label="Next month">
          <ChevronRight className="size-6" />
        </Link>
      </div>

      <table className="w-full table-fixed border-separate border-spacing-y-1.5 text-center">
        <caption className="sr-only">Attendance calendar for {formatMonth(month)}</caption>
        <thead>
          <tr className="bg-slate-100">
            {WEEKDAYS.map((d, i) => (
              <th
                key={d}
                scope="col"
                className={`py-2 text-sm font-semibold text-slate-700 ${i === 0 ? "rounded-l-lg" : ""} ${i === 6 ? "rounded-r-lg" : ""}`}
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((iso, i) => {
                if (!iso) return <td key={i} />;
                const day = byDate.get(iso)!;
                const style = STATUS_STYLES[day.status];
                const isToday = iso === today;
                return (
                  <td key={iso} className="py-0.5">
                    <span
                      title={describe(day)}
                      aria-label={describe(day)}
                      className={`mx-auto grid size-9 place-items-center rounded-full text-[15px] font-semibold sm:size-10 ${style.chip} ${
                        day.status === "off" || day.status === "none" ? "font-medium" : ""
                      } ${isToday ? "outline-2 outline-offset-2 outline-brand" : ""}`}
                    >
                      {Number(iso.slice(8))}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
