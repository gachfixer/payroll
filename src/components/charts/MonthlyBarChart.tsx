"use client";
import { useState } from "react";
import { ChartTooltip } from "./ChartTooltip";
import { formatChartValue, type ChartFormat } from "./formatters";
import { useElementWidth } from "./useElementWidth";

export interface BarDatum {
  key: string;
  label: string; // short x-axis label
  value: number | null; // null = no data (e.g. a future month)
  title: string; // tooltip heading
  details: string[];
}

interface MonthlyBarChartProps {
  data: BarDatum[];
  max: number;
  ticks: number[];
  format: ChartFormat;
  highlightKey?: string;
  ariaLabel: string;
  height?: number;
}

/** Bar with 4px rounded data-end, square at the baseline. */
function roundedTopBar(x0: number, x1: number, top: number, base: number, r: number) {
  return `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x1 - r}Q${x1},${top} ${x1},${top + r}V${base}Z`;
}

/** Single-series vertical bars from a zero baseline, with per-bar hover tooltips. */
export function MonthlyBarChart({ data, max, ticks, format, highlightKey, ariaLabel, height = 260 }: MonthlyBarChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { top: 24, right: 8, bottom: 28, left: 40 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const band = plotW / data.length;
  const barW = Math.max(6, Math.min(36, band * 0.6));
  const y = (v: number) => m.top + plotH - (v / max) * plotH;
  const active = hover !== null ? data[hover] : null;

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} className="stroke-slate-200" strokeWidth={1} />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px]">
              {formatChartValue(format, t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = m.left + band * i + band / 2;
          const h = d.value === null ? 0 : Math.max(2, plotH - (y(d.value) - m.top));
          const top = m.top + plotH - h;
          const highlighted = d.key === highlightKey;
          return (
            <g key={d.key}>
              {d.value !== null && (
                <path
                  d={roundedTopBar(cx - barW / 2, cx + barW / 2, top, top + h, Math.min(4, h, barW / 2))}
                  className={hover === i || highlighted ? "fill-brand-dark" : "fill-brand"}
                />
              )}
              {highlighted && d.value !== null && (
                <text x={cx} y={top - 6} textAnchor="middle" className="fill-ink text-[11px] font-semibold">
                  {formatChartValue(format, d.value)}
                </text>
              )}
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className={`text-[11px] ${highlighted ? "fill-ink font-semibold" : "fill-slate-500"}`}
              >
                {d.label}
              </text>
              {/* Hit target larger than the mark */}
              <rect
                x={cx - band / 2}
                y={m.top}
                width={band}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onClick={() => setHover(i)}
              />
            </g>
          );
        })}
        <line x1={m.left} x2={width - m.right} y1={y(0)} y2={y(0)} className="stroke-slate-400" strokeWidth={1} />
      </svg>
      {active && hover !== null && (
        <ChartTooltip
          x={m.left + band * hover + band / 2}
          y={active.value === null ? m.top + plotH : y(active.value)}
          width={width}
          title={active.title}
          lines={active.value === null ? ["No data"] : active.details}
        />
      )}
    </div>
  );
}
