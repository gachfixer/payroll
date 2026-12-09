import { Check } from "lucide-react";
import type { RunStatus } from "@/lib/payroll/repository";

const STEPS: { id: RunStatus; label: string }[] = [
  { id: "draft", label: "Draft" },
  { id: "processed", label: "Processed" },
  { id: "approved", label: "Approved" },
  { id: "paid", label: "Paid" },
];

export function RunStatusSteps({ status }: { status: RunStatus }) {
  const at = STEPS.findIndex((s) => s.id === status);
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Payroll progress">
      {STEPS.map((s, i) => {
        const done = i < at || status === "paid";
        const current = i === at && status !== "paid";
        return (
          <li key={s.id} className="flex items-center gap-2">
            <span
              className={`grid size-7 place-items-center rounded-full text-xs font-bold ${
                done ? "bg-green-600 text-white" : current ? "bg-brand text-white" : "bg-slate-200 text-slate-600"
              }`}
              aria-hidden
            >
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`text-sm ${current ? "font-bold text-ink" : "text-slate-600"}`}>
              {s.label}
              {current && <span className="sr-only"> (current)</span>}
            </span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-slate-300" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
