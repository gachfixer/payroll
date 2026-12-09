import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { recordedDaysDesc } from "@/components/attendance/AttendanceView";
import { PeriodSwitcher } from "@/components/attendance/PeriodSwitcher";
import { RecentAttendanceTable } from "@/components/attendance/RecentAttendanceTable";
import { historyHref } from "@/components/attendance/links";
import { STATUS_STYLES } from "@/components/attendance/status";
import { formatRate } from "@/lib/attendance/classify";
import { resolveMonth } from "@/lib/attendance/params";
import { getMonthAttendance } from "@/lib/attendance/repository";
import type { DayStatus } from "@/lib/attendance/types";
import { addMonths, formatMonth, todayIso } from "@/lib/dates";
import { requireEmployee } from "@/lib/auth/current";
import { getEmployee, workPolicy } from "@/lib/employees/repository";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata = { title: "Attendance History" };

const FILTERS: (DayStatus | "all")[] = ["all", "present", "late", "early_exit", "absent"];

async function HistoryContent({ searchParams }: { searchParams: PageProps<"/my-attendance/history">["searchParams"] }) {
  const params = await searchParams;
  const user = await requireEmployee();
  const record = await getEmployee(user.employeeId);
  if (!record) notFound();
  const employee = { id: record.id, policy: workPolicy(record) };
  const month = resolveMonth(params, todayIso());
  const statusParam = Array.isArray(params.status) ? params.status[0] : params.status;
  const status = FILTERS.includes(statusParam as DayStatus) ? (statusParam as DayStatus) : "all";

  const data = await getMonthAttendance(employee, month);
  const all = recordedDaysDesc(data);
  const rows = status === "all" ? all : all.filter((d) => d.status === status);
  const s = data.summary;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodSwitcher
          label={formatMonth(month)}
          prevHref={historyHref(addMonths(month, -1), status)}
          nextHref={historyHref(addMonths(month, 1), status)}
        />
        <p className="text-sm text-slate-600">
          {s.presentDays} of {s.workingDays} working days attended · Rate{" "}
          <span className="font-semibold text-ink">{formatRate(s.attendanceRate)}</span>
        </p>
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const count = f === "all" ? all.length : all.filter((d) => d.status === f).length;
          const active = f === status;
          return (
            <Link
              key={f}
              href={historyHref(month, f)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                active ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand/50"
              }`}
            >
              {f !== "all" && <span className={`size-2.5 rounded-full ${STATUS_STYLES[f].dot}`} aria-hidden />}
              {f === "all" ? "All days" : STATUS_STYLES[f].label} ({count})
            </Link>
          );
        })}
      </nav>

      <RecentAttendanceTable
        days={rows}
        title={`Attendance for ${formatMonth(month)}`}
        emptyMessage={status === "all" ? "No attendance recorded for this month." : "No days match this filter."}
      />
    </div>
  );
}

export default function AttendanceHistoryPage({ searchParams }: PageProps<"/my-attendance/history">) {
  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-7">
      <PageHeader
        title="Attendance History"
        breadcrumb={[{ label: "My Attendance", href: "/my-attendance" }, { label: "Attendance History" }]}
        description="Every working day you have been recorded for, with check-in and check-out times."
        actions={
          <Link
            href="/my-attendance"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-brand shadow-sm hover:bg-blue-50"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back to My Attendance
          </Link>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />}>
        <HistoryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
