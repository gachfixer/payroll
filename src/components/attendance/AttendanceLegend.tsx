import { Card } from "@/components/ui/Card";
import type { DayStatus } from "@/lib/attendance/types";
import { STATUS_STYLES } from "./status";

const ORDER: DayStatus[] = ["present", "absent", "late", "early_exit", "leave", "off"];

export function AttendanceLegend() {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-lg font-bold text-ink">Attendance Legend</h2>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2.5">
        {ORDER.map((status) => (
          <li key={status} className="flex items-center gap-2 text-sm text-slate-700">
            <span className={`size-3.5 rounded-full ring-[3px] ring-slate-100 ${STATUS_STYLES[status].dot}`} aria-hidden />
            {STATUS_STYLES[status].label}
          </li>
        ))}
      </ul>
    </Card>
  );
}
