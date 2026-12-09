import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AttendanceDay } from "@/lib/attendance/types";
import { formatClock, formatDayLong, formatDuration } from "@/lib/dates";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "./status";

const time = (m: number | null) => (m === null ? "—" : formatClock(m));
const hours = (m: number | null) => (m === null ? "—" : formatDuration(m));

interface RecentAttendanceTableProps {
  days: AttendanceDay[];
  title?: string;
  viewAllHref?: string;
  emptyMessage?: string;
}

/** Attendance rows as a table on wider screens and as stacked cards on phones. */
export function RecentAttendanceTable({
  days,
  title = "Recent Attendance",
  viewAllHref,
  emptyMessage = "No attendance recorded for this period.",
}: RecentAttendanceTableProps) {
  return (
    <Card className="flex flex-col p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink">{title}</h2>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="inline-flex items-center gap-0.5 rounded-md text-[15px] font-semibold text-brand hover:text-brand-dark hover:underline focus-visible:outline-2 focus-visible:outline-brand"
          >
            View All <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>

      {days.length === 0 ? (
        <p className="py-10 text-center text-muted">{emptyMessage}</p>
      ) : (
        <>
          <table className="hidden w-full text-left text-[15px] sm:table">
            <thead>
              <tr className="bg-slate-100 text-sm text-ink">
                <th scope="col" className="rounded-l-lg px-3 py-2.5 font-semibold">Date</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Check In</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Check Out</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Total Hours</th>
                <th scope="col" className="rounded-r-lg px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {days.map((d) => (
                <tr key={d.date} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-3 py-3">{formatDayLong(d.date)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{time(d.checkInMinutes)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{time(d.checkOutMinutes)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{hours(d.workedMinutes)}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-slate-100 sm:hidden">
            {days.map((d) => (
              <li key={d.date} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{formatDayLong(d.date)}</span>
                  <StatusBadge status={d.status} />
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-muted">Check In</dt>
                    <dd className="font-medium text-slate-800">{time(d.checkInMinutes)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Check Out</dt>
                    <dd className="font-medium text-slate-800">{time(d.checkOutMinutes)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Total Hours</dt>
                    <dd className="font-medium text-slate-800">{hours(d.workedMinutes)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
