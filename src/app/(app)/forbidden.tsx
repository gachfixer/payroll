import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function Forbidden() {
  return (
    <div className="p-4 sm:p-6 lg:p-7">
      <Card className="mx-auto max-w-xl px-6 py-10 text-center">
        <ShieldAlert className="mx-auto size-10 text-red-500" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold text-ink">You don&apos;t have access to this page</h1>
        <p className="mt-2 text-muted">Your role does not include this module. Contact your administrator if you need access.</p>
        <Link href="/dashboard" className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">
          Go to dashboard
        </Link>
      </Card>
    </div>
  );
}
