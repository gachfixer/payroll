import type { ReactNode } from "react";

export type Tone = "green" | "amber" | "red" | "blue" | "purple" | "slate" | "sky";

const TONES: Record<Tone, string> = {
  green: "bg-green-100 text-green-700",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
  blue: "bg-blue-100 text-brand-dark",
  purple: "bg-purple-100 text-purple-700",
  slate: "bg-slate-100 text-slate-600",
  sky: "bg-sky-100 text-sky-700",
};

export function Badge({ tone = "slate", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-0.5 text-[13px] font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

const STATUS: Record<string, [Tone, string]> = {
  pending: ["amber", "Pending"],
  approved: ["green", "Approved"],
  rejected: ["red", "Rejected"],
  cancelled: ["slate", "Cancelled"],
  completed: ["green", "Completed"],
  draft: ["slate", "Draft"],
  processed: ["amber", "Awaiting approval"],
  paid: ["green", "Paid"],
  active: ["green", "Active"],
  on_leave: ["sky", "On leave"],
  suspended: ["amber", "Suspended"],
  terminated: ["red", "Terminated"],
  inactive: ["slate", "Inactive"],
};

export function StatusBadge({ status }: { status: string }) {
  const [tone, label] = STATUS[status] ?? ["slate", status];
  return <Badge tone={tone}>{label}</Badge>;
}
