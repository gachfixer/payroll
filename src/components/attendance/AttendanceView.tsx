import type { MonthAttendance, WorkPolicy } from "@/lib/attendance/types";
import { addMonths } from "@/lib/dates";
import { AttendanceCalendar } from "./AttendanceCalendar";
import { AttendanceLegend } from "./AttendanceLegend";
import { AttendanceNotes } from "./AttendanceNotes";
import { AttendanceSummaryCards } from "./AttendanceSummaryCards";
import { RecentAttendanceTable } from "./RecentAttendanceTable";
import { attendanceHref, historyHref } from "./links";

/** Days that count towards attendance (not weekends, holidays or future dates), newest first. */
export function recordedDaysDesc(data: MonthAttendance) {
  return data.days.filter((d) => d.status !== "off" && (d.status !== "none" || d.checkInMinutes !== null)).reverse();
}

export function AttendanceView({ data, policy, today }: { data: MonthAttendance; policy: WorkPolicy; today: string }) {
  const { month } = data;
  return (
    <div className="space-y-4">
      <AttendanceSummaryCards summary={data.summary} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <AttendanceCalendar
          month={month}
          days={data.days}
          today={today}
          prevHref={attendanceHref(addMonths(month, -1))}
          nextHref={attendanceHref(addMonths(month, 1))}
        />
        <RecentAttendanceTable days={recordedDaysDesc(data).slice(0, 5)} viewAllHref={historyHref(month)} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <AttendanceLegend />
        <AttendanceNotes policy={policy} />
      </div>
    </div>
  );
}
