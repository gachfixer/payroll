import Link from "next/link";
import { SearchX } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function NotFound() {
  return (
    <div className="p-4 sm:p-6 lg:p-7">
      <Card className="mx-auto max-w-xl px-6 py-10 text-center">
        <SearchX className="mx-auto size-10 text-slate-400" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold text-ink">Not found</h1>
        <p className="mt-2 text-muted">The record you are looking for does not exist or has been removed.</p>
        <Link href="/dashboard" className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">
          Go to dashboard
        </Link>
      </Card>
    </div>
  );
}
