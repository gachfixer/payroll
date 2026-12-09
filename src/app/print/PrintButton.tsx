"use client";
import { ArrowLeft, Printer } from "lucide-react";
import { useRouter } from "next/navigation";

export function PrintToolbar({ title }: { title: string }) {
  const router = useRouter();
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 print:hidden">
      <button type="button" onClick={() => router.back()} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand hover:bg-blue-50">
        <ArrowLeft className="size-4" aria-hidden /> Back
      </button>
      <p className="hidden truncate font-semibold text-ink sm:block">{title}</p>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
      >
        <Printer className="size-4" aria-hidden /> Print / Save as PDF
      </button>
    </div>
  );
}
