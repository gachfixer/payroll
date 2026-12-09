import { Suspense } from "react";
import { AttendancePageHeader } from "@/components/attendance/AttendancePageHeader";
import { AttendanceSkeleton } from "@/components/attendance/AttendanceSkeleton";
import { AttendanceSummaryView } from "@/components/attendance/AttendanceSummaryView";
import { AttendanceTabs } from "@/components/attendance/AttendanceTabs";
import { AttendanceTrendView } from "@/components/attendance/AttendanceTrendView";
import { AttendanceView } from "@/components/attendance/AttendanceView";
import { resolveMonth, resolveTab, yearMonths } from "@/lib/attendance/params";
import { getAttendanceRange, getMonthAttendance } from "@/lib/attendance/repository";
import { todayIso } from "@/lib/dates";
import { requireEmployee } from "@/lib/auth/current";
import { getEmployee, workPolicy } from "@/lib/employees/repository";
import { notFound } from "next/navigation";

export const metadata = { title: "My Attendance" };

async function AttendanceContent({ searchParams }: { searchParams: PageProps<"/my-attendance">["searchParams"] }) {
  const params = await searchParams;
  const user = await requireEmployee();
  const record = await getEmployee(user.employeeId);
  if (!record) notFound();
  const employee = { id: record.id, policy: workPolicy(record) };
  const today = todayIso();
  const month = resolveMonth(params, today);
  const tab = resolveTab(params);

  let view;
  if (tab === "attendance") {
    const data = await getMonthAttendance(employee, month);
    view = <AttendanceView data={data} policy={employee.policy} today={today} />;
  } else {
    const range = yearMonths(month, today);
    const [data, year] = await Promise.all([
      getMonthAttendance(employee, month),
      range ? getAttendanceRange(employee, range.from, range.to) : Promise.resolve([]),
    ]);
    view =
      tab === "summary" ? (
        <AttendanceSummaryView data={data} year={year} />
      ) : (
        <AttendanceTrendView month={month} year={year} policy={employee.policy} />
      );
  }

  return (
    <div className="space-y-4">
      <AttendanceTabs active={tab} month={month} />
      {view}
    </div>
  );
}

export default function MyAttendancePage({ searchParams }: PageProps<"/my-attendance">) {
  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-7">
      <AttendancePageHeader />
      <Suspense fallback={<AttendanceSkeleton />}>
        <AttendanceContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
