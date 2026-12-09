import type { DayStatus } from "@/lib/attendance/types";

interface StatusStyle {
  label: string;
  /** Legend dot */
  dot: string;
  /** Calendar date chip */
  chip: string;
  /** Table status badge */
  badge: string;
}

export const STATUS_STYLES: Record<DayStatus, StatusStyle> = {
  present: {
    label: "Present",
    dot: "bg-status-present",
    chip: "bg-green-100 text-green-900 ring-1 ring-green-300/70",
    badge: "bg-green-100 text-green-700",
  },
  absent: {
    label: "Absent",
    dot: "bg-status-absent",
    chip: "bg-red-100 text-red-900 ring-1 ring-red-300/70",
    badge: "bg-red-100 text-red-700",
  },
  late: {
    label: "Late",
    dot: "bg-status-late",
    chip: "bg-amber-100 text-amber-900 ring-1 ring-amber-300/80",
    badge: "bg-amber-100 text-amber-800",
  },
  early_exit: {
    label: "Early Exit",
    dot: "bg-status-early",
    chip: "bg-purple-100 text-purple-900 ring-1 ring-purple-300/70",
    badge: "bg-purple-100 text-purple-700",
  },
  leave: {
    label: "On Leave",
    dot: "bg-sky-500",
    chip: "bg-sky-100 text-sky-900 ring-1 ring-sky-300/70",
    badge: "bg-sky-100 text-sky-700",
  },
  off: {
    label: "Weekend / Holiday",
    dot: "bg-status-off",
    chip: "bg-slate-100 text-slate-500",
    badge: "bg-slate-100 text-slate-600",
  },
  none: {
    label: "No record",
    dot: "bg-white ring-1 ring-slate-300",
    chip: "text-ink",
    badge: "bg-slate-100 text-slate-600",
  },
};

export function StatusBadge({ status }: { status: DayStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-sm font-semibold ${s.badge}`}>
      {s.label}
    </span>
  );
}
