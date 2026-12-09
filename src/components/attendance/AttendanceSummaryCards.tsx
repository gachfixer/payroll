import { CalendarCheck, CalendarDays, Clock, LogOut, UserRound } from "lucide-react";
import { formatRate } from "@/lib/attendance/classify";
import type { AttendanceSummary } from "@/lib/attendance/types";
import { AttendanceSummaryCard } from "./AttendanceSummaryCard";

export function AttendanceSummaryCards({ summary }: { summary: AttendanceSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <AttendanceSummaryCard icon={CalendarDays} tone="teal" label="Present Days" value={summary.presentDays} />
      <AttendanceSummaryCard icon={UserRound} tone="red" label="Absent Days" value={summary.absentDays} />
      <AttendanceSummaryCard icon={Clock} tone="amber" label="Late Entries" value={summary.lateEntries} />
      <AttendanceSummaryCard icon={LogOut} tone="purple" label="Early Exits" value={summary.earlyExits} />
      <div className="col-span-2 md:col-span-1">
        <AttendanceSummaryCard
          icon={CalendarCheck}
          tone="blue"
          label="Attendance Rate"
          value={formatRate(summary.attendanceRate)}
          valueClassName="text-green-600"
        />
      </div>
    </div>
  );
}
