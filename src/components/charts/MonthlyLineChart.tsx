"use client";
import { useState } from "react";
import { ChartTooltip } from "./ChartTooltip";
import { formatChartValue, type ChartFormat } from "./formatters";
import { useElementWidth } from "./useElementWidth";

export interface LineDatum {
  key: string;
  label: string;
  value: number | null;
  title: string;
  details: string[];
}

interface MonthlyLineChartProps {
  data: LineDatum[];
  min: number;
  max: number;
  ticks: number[];
  format: ChartFormat;
  references?: { value: number; label: string }[];
  ariaLabel: string;
  height?: number;
}

/** Single-series line with markers, reference lines and a crosshair tooltip. */
export function MonthlyLineChart({ data, min, max, ticks, format, references = [], ariaLabel, height = 260 }: MonthlyLineChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { top: 20, right: 12, bottom: 28, left: 64 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const band = plotW / data.length;
  const x = (i: number) => m.left + band * i + band / 2;
  const y = (v: number) => m.top + plotH - ((v - min) / (max - min)) * plotH;

  const path = data
    .map((d, i) => (d.value === null ? null : `${x(i)},${y(d.value)}`))
    .reduce<string[]>((segs, p, i, all) => {
      if (p) segs.push(`${i === 0 || all[i - 1] === null ? "M" : "L"}${p}`);
      return segs;
    }, [])
    .join("");
  const active = hover !== null ? data[hover] : null;

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} className="stroke-slate-200" />
            <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px]">
              {formatChartValue(format, t)}
            </text>
          </g>
        ))}
        {references.map((r) => (
          <g key={r.label}>
            <line x1={m.left} x2={width - m.right} y1={y(r.value)} y2={y(r.value)} className="stroke-slate-500" strokeDasharray="4 4" />
          </g>
        ))}
        {active && hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + plotH} className="stroke-slate-300" />
        )}
        <path d={path} fill="none" className="stroke-brand" strokeWidth={2} strokeLinejoin="round" />
        {data.map((d, i) =>
          d.value === null ? null : (
            <circle
              key={d.key}
              cx={x(i)}
              cy={y(d.value)}
              r={hover === i ? 5.5 : 4}
              className="fill-brand stroke-white"
              strokeWidth={2}
            />
          ),
        )}
        {data.map((d, i) => (
          <g key={`${d.key}-hit`}>
            <text x={x(i)} y={height - 8} textAnchor="middle" className="fill-slate-500 text-[11px]">
              {d.label}
            </text>
            <rect
              x={x(i) - band / 2}
              y={m.top}
              width={band}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onClick={() => setHover(i)}
            />
          </g>
        ))}
      </svg>
      {references.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 pl-16 text-xs text-slate-600">
          {references.map((r) => (
            <li key={r.label} className="flex items-center gap-2">
              <svg width="20" height="2" aria-hidden>
                <line x1="0" x2="20" y1="1" y2="1" className="stroke-slate-500" strokeWidth={2} strokeDasharray="4 3" />
              </svg>
              {r.label} ({formatChartValue(format, r.value)})
            </li>
          ))}
        </ul>
      )}
      {active && hover !== null && (
        <ChartTooltip
          x={x(hover)}
          y={active.value === null ? m.top + plotH / 2 : y(active.value)}
          width={width}
          title={active.title}
          lines={active.value === null ? ["No data"] : active.details}
        />
      )}
    </div>
  );
}
