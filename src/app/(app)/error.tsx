"use client";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function EmployeeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="p-4 sm:p-6 lg:p-7">
      <Card className="mx-auto max-w-xl px-6 py-10 text-center">
        <AlertTriangle className="mx-auto size-10 text-amber-500" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold text-ink">We couldn&apos;t load this page</h1>
        <p className="mt-2 text-muted">
          Please try again. If the problem continues, check that PostgreSQL is running, that the settings in{" "}
          <code className="rounded bg-slate-100 px-1">.env</code> are correct and that{" "}
          <code className="rounded bg-slate-100 px-1">npm run db:setup</code> has been run.
        </p>
        {process.env.NODE_ENV !== "production" && <p className="mt-3 text-sm text-red-600">{error.message}</p>}
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Try again
        </button>
      </Card>
    </div>
  );
}
