const kes = new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kesWhole = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

/** "KSh 48,500.00" */
export function money(value: number | string | null | undefined, opts: { whole?: boolean; prefix?: boolean } = {}) {
  const n = Number(value ?? 0);
  const text = (opts.whole ? kesWhole : kes).format(n);
  return opts.prefix === false ? text : `KSh ${text}`;
}

export function num(value: number | string | null | undefined) {
  return kes.format(Number(value ?? 0));
}

export function formatDate(value: string | Date | null | undefined, style: "short" | "long" = "short") {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00Z` : value) : value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: style === "long" ? "long" : "short",
    year: "numeric",
    timeZone: typeof value === "string" && value.length === 10 ? "UTC" : "Africa/Nairobi",
  });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Nairobi",
  });
}

export function periodLabel(period: string) {
  const [y, m] = period.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
