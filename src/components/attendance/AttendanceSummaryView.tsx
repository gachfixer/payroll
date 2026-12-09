import Link from "next/link";
import { formatRate } from "@/lib/attendance/classify";
import type { MonthAttendance } from "@/lib/attendance/types";
import { addMonths, formatClock, formatDuration, formatMonth, type MonthKey } from "@/lib/dates";
import { Card } from "@/components/ui/Card";
import { AttendanceSummaryCards } from "./AttendanceSummaryCards";
import { PeriodSwitcher } from "./PeriodSwitcher";
import { attendanceHref } from "./links";

const SEGMENTS = [
  { key: "onTime", label: "Present (on time)", className: "bg-status-present" },
  { key: "late", label: "Late", className: "bg-status-late" },
  { key: "early", label: "Early exit", className: "bg-status-early" },
  { key: "absent", label: "Absent", className: "bg-status-absent" },
] as const;

interface AttendanceSummaryViewProps {
  data: MonthAttendance;
  year: MonthAttendance[];
}

export function AttendanceSummaryView({ data, year }: AttendanceSummaryViewProps) {
  const s = data.summary;
  const counts = {
    onTime: s.presentDays - s.lateEntries - s.earlyExits,
    late: s.lateEntries,
    early: s.earlyExits,
    absent: s.absentDays,
  };
  const stats: [string, string][] = [
    ["Working days so far", String(s.workingDays)],
    ["Days attended", String(s.presentDays)],
    ["Total hours worked", s.totalWorkedMinutes ? formatDuration(s.totalWorkedMinutes) : "—"],
    ["Average hours per day", s.averageWorkedMinutes ? formatDuration(s.averageWorkedMinutes) : "—"],
    ["Average check-in", s.averageCheckInMinutes ? formatClock(s.averageCheckInMinutes) : "—"],
    ["Average check-out", s.averageCheckOutMinutes ? formatClock(s.averageCheckOutMinutes) : "—"],
  ];
  const yearLabel = data.month.slice(0, 4);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink">Summary for {formatMonth(data.month)}</h2>
        <PeriodSwitcher
          label={formatMonth(data.month)}
          prevHref={attendanceHref(addMonths(data.month, -1), "summary")}
          nextHref={attendanceHref(addMonths(data.month, 1), "summary")}
        />
      </div>
      <AttendanceSummaryCards summary={s} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <Card className="p-4 sm:p-5">
          <h3 className="text-lg font-bold text-ink">Attendance Breakdown</h3>
          <p className="text-sm text-muted">Share of {s.workingDays} working days</p>
          {s.workingDays ? (
            <>
              <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                {SEGMENTS.map(({ key, className }) =>
                  counts[key] ? (
                    <div key={key} className={className} style={{ width: `${(counts[key] / s.workingDays) * 100}%` }} />
                  ) : null,
                )}
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-2.5 text-sm">
                {SEGMENTS.map(({ key, label, className }) => (
                  <li key={key} className="flex items-center gap-2 text-slate-700">
                    <span className={`size-3 rounded-full ${className}`} aria-hidden />
                    {label}
                    <span className="ml-auto font-semibold text-ink">{counts[key]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="py-8 text-center text-muted">No working days recorded for this month yet.</p>
          )}
          <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {stats.map(([label, value]) => (
              <div key={label} className="flex justify-between py-2.5 text-[15px]">
                <dt className="text-slate-600">{label}</dt>
                <dd className="font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="min-w-0 p-4 sm:p-5">
          <h3 className="text-lg font-bold text-ink">{yearLabel} Monthly Summary</h3>
          <p className="text-sm text-muted">Select a month to view its details.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="bg-slate-100 text-ink">
                  {["Month", "Working days", "Present", "Absent", "Late", "Early exits", "Rate"].map((h, i, a) => (
                    <th
                      key={h}
                      scope="col"
                      className={`px-3 py-2.5 font-semibold ${i === 0 ? "rounded-l-lg" : "text-right"} ${i === a.length - 1 ? "rounded-r-lg" : ""}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {year.map((m) => {
                  const selected = m.month === data.month;
                  return (
                    <tr key={m.month} className={selected ? "bg-blue-50" : "hover:bg-slate-50"}>
                      <th scope="row" className="px-3 py-2.5 font-medium">
                        <Link
                          href={attendanceHref(m.month as MonthKey, "summary")}
                          scroll={false}
                          aria-current={selected ? "true" : undefined}
                          className="text-brand hover:underline"
                        >
                          {formatMonth(m.month, "short")}
                        </Link>
                      </th>
                      <td className="px-3 py-2.5 text-right">{m.summary.workingDays}</td>
                      <td className="px-3 py-2.5 text-right">{m.summary.presentDays}</td>
                      <td className="px-3 py-2.5 text-right">{m.summary.absentDays}</td>
                      <td className="px-3 py-2.5 text-right">{m.summary.lateEntries}</td>
                      <td className="px-3 py-2.5 text-right">{m.summary.earlyExits}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatRate(m.summary.attendanceRate)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
