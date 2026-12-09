import { formatRate } from "@/lib/attendance/classify";
import type { MonthAttendance, WorkPolicy } from "@/lib/attendance/types";
import { formatClock, formatDuration, formatMonth, type MonthKey } from "@/lib/dates";
import { Card } from "@/components/ui/Card";
import { MonthlyBarChart } from "@/components/charts/MonthlyBarChart";
import { MonthlyLineChart } from "@/components/charts/MonthlyLineChart";
import { PeriodSwitcher } from "./PeriodSwitcher";
import { attendanceHref } from "./links";

interface AttendanceTrendViewProps {
  month: MonthKey;
  year: MonthAttendance[];
  policy: WorkPolicy;
}

export function AttendanceTrendView({ month, year, policy }: AttendanceTrendViewProps) {
  const yearNum = Number(month.slice(0, 4));
  const counted = year.filter((m) => m.summary.workingDays > 0);
  const totals = counted.reduce(
    (t, m) => ({
      working: t.working + m.summary.workingDays,
      present: t.present + m.summary.presentDays,
      late: t.late + m.summary.lateEntries,
      early: t.early + m.summary.earlyExits,
    }),
    { working: 0, present: 0, late: 0, early: 0 },
  );
  const best = counted.reduce<MonthAttendance | null>(
    (b, m) => (!b || (m.summary.attendanceRate ?? 0) > (b.summary.attendanceRate ?? 0) ? m : b),
    null,
  );

  const label = (m: MonthAttendance) => formatMonth(m.month, "short").slice(0, 3);
  const rateData = year.map((m) => ({
    key: m.month,
    label: label(m),
    value: m.summary.workingDays ? m.summary.attendanceRate : null,
    title: formatMonth(m.month),
    details: [
      `Attendance rate: ${formatRate(m.summary.attendanceRate)}`,
      `${m.summary.presentDays} of ${m.summary.workingDays} working days`,
    ],
  }));
  const checkInData = year.map((m) => ({
    key: m.month,
    label: label(m),
    value: m.summary.averageCheckInMinutes,
    title: formatMonth(m.month),
    details: m.summary.averageCheckInMinutes
      ? [
          `Average check-in: ${formatClock(m.summary.averageCheckInMinutes)}`,
          `Late entries: ${m.summary.lateEntries}`,
          `Average day: ${m.summary.averageWorkedMinutes ? formatDuration(m.summary.averageWorkedMinutes) : "—"}`,
        ]
      : [],
  }));
  const lateLimit = policy.startMinutes + policy.graceMinutes;

  const highlights: [string, string][] = [
    [`${yearNum} attendance rate`, totals.working ? formatRate((totals.present / totals.working) * 100) : "—"],
    ["Best month", best ? `${formatMonth(best.month, "short")} · ${formatRate(best.summary.attendanceRate)}` : "—"],
    ["Late entries this year", String(totals.late)],
    ["Early exits this year", String(totals.early)],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink">Attendance Trend · {yearNum}</h2>
        <PeriodSwitcher
          label={String(yearNum)}
          unit="year"
          prevHref={attendanceHref(`${yearNum - 1}-12` as MonthKey, "trend")}
          nextHref={attendanceHref(`${yearNum + 1}-01` as MonthKey, "trend")}
        />
      </div>

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {highlights.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
            <dt className="text-sm text-slate-600">{k}</dt>
            <dd className="mt-1 text-xl font-bold text-ink sm:text-2xl">{v}</dd>
          </div>
        ))}
      </dl>

      {counted.length === 0 ? (
        <Card className="px-6 py-14 text-center text-muted">No attendance recorded for {yearNum}.</Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="min-w-0 p-4 sm:p-5">
            <h3 className="text-lg font-bold text-ink">Monthly attendance rate</h3>
            <p className="mb-2 text-sm text-muted">Days attended as a share of working days</p>
            <MonthlyBarChart
              data={rateData}
              max={100}
              ticks={[0, 25, 50, 75, 100]}
              format="percent"
              highlightKey={month}
              ariaLabel={`Monthly attendance rate for ${yearNum}`}
            />
          </Card>
          <Card className="min-w-0 p-4 sm:p-5">
            <h3 className="text-lg font-bold text-ink">Average check-in time</h3>
            <p className="mb-2 text-sm text-muted">Compared with the official start time and the late threshold</p>
            <MonthlyLineChart
              data={checkInData}
              min={policy.startMinutes - 30}
              max={lateLimit + 15}
              ticks={[policy.startMinutes - 30, policy.startMinutes - 15, policy.startMinutes, lateLimit]}
              format="clock"
              references={[
                { value: policy.startMinutes, label: "Start time" },
                { value: lateLimit, label: "Late after" },
              ]}
              ariaLabel={`Average check-in time by month for ${yearNum}`}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
