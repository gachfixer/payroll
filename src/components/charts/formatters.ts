import { formatClock } from "@/lib/dates";

/** Value formats a chart can use. Named rather than passed as functions so server components can pick one. */
export type ChartFormat = "percent" | "clock";

export function formatChartValue(format: ChartFormat, value: number): string {
  return format === "percent" ? `${Math.round(value * 10) / 10}%` : formatClock(value);
}
