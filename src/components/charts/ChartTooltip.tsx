export function ChartTooltip({ x, y, width, title, lines }: { x: number; y: number; width: number; title: string; lines: string[] }) {
  const left = Math.min(Math.max(x, 80), width - 80);
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-navy px-3 py-2 text-xs text-white shadow-lg"
      style={{ left, top: y - 10 }}
    >
      <p className="font-semibold">{title}</p>
      {lines.map((l) => (
        <p key={l} className="whitespace-nowrap text-white/85">{l}</p>
      ))}
    </div>
  );
}
