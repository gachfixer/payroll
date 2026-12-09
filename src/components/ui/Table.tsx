import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

/** Horizontally scrollable table inside its card, so the page itself never overflows. */
export function Table({ children, minWidth = 640 }: { children: ReactNode; minWidth?: number }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead>
      <tr className="bg-slate-100 text-ink [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg">{children}</tr>
    </thead>
  );
}

export function Th({ children, className = "", ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th scope="col" className={`whitespace-nowrap px-3 py-2.5 font-semibold ${className}`} {...props}>
      {children}
    </th>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-slate-100 text-slate-800">{children}</tbody>;
}

export function Td({ children, className = "", ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    // Right-aligned cells hold amounts and actions: keep them on one line.
    <td className={`px-3 py-2.5 align-middle ${className.includes("text-right") ? "whitespace-nowrap tabular-nums" : ""} ${className}`} {...props}>
      {children}
    </td>
  );
}
