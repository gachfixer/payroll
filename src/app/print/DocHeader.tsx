import { GraduationCap } from "lucide-react";

export function DocHeader({ org, title, subtitle }: { org: { name: string; address: string | null; kra_pin: string | null; phone: string | null; email: string | null }; title: string; subtitle: string }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-navy pb-4">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-navy text-white print:border print:border-navy">
          <GraduationCap className="size-7" aria-hidden />
        </span>
        <div>
          <p className="text-lg font-bold text-navy">{org.name}</p>
          <p className="text-xs text-slate-600">{org.address}</p>
          <p className="text-xs text-slate-600">
            {org.phone} · {org.email} · PIN {org.kra_pin}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-xl font-bold uppercase tracking-wide text-ink">{title}</p>
        <p className="text-sm text-slate-600">{subtitle}</p>
      </div>
    </header>
  );
}
