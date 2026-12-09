import { Info } from "lucide-react";
import { formatClock, formatDuration } from "@/lib/dates";
import type { WorkPolicy } from "@/lib/attendance/types";

export function AttendanceNotes({ policy }: { policy: WorkPolicy }) {
  const hours = formatDuration(policy.endMinutes - policy.startMinutes).replace(/h 00m$/, " hours");
  return (
    <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-brand">
        <Info className="size-6 fill-brand text-white" aria-hidden />
        Notes
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-10 text-[15px] text-slate-700 marker:text-slate-500">
        <li>
          Attendance is based on your official working hours: {formatClock(policy.startMinutes).replace(/^0/, "")} –{" "}
          {formatClock(policy.endMinutes).replace(/^0/, "")} ({hours}).
        </li>
        <li>Contact HR for any attendance adjustments or discrepancies.</li>
      </ul>
    </section>
  );
}
