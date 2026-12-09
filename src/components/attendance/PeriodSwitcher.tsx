import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PeriodSwitcherProps {
  label: string;
  prevHref: string;
  nextHref: string;
  unit?: "month" | "year";
}

export function PeriodSwitcher({ label, prevHref, nextHref, unit = "month" }: PeriodSwitcherProps) {
  const btn =
    "grid size-9 place-items-center rounded-full text-brand hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-brand";
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-1 py-0.5 shadow-sm">
      <Link href={prevHref} scroll={false} className={btn} aria-label={`Previous ${unit}`}>
        <ChevronLeft className="size-5" />
      </Link>
      <span className="min-w-36 text-center font-semibold text-ink" aria-live="polite">
        {label}
      </span>
      <Link href={nextHref} scroll={false} className={btn} aria-label={`Next ${unit}`}>
        <ChevronRight className="size-5" />
      </Link>
    </div>
  );
}
