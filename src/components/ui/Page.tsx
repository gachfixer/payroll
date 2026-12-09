import type { ReactNode } from "react";
import { PageHeader } from "./PageHeader";

/** Standard page frame: header + content with consistent padding. */
export function Page({
  title,
  description,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  description?: string;
  breadcrumb?: { label: string; href?: string }[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-7">
      <PageHeader title={title} breadcrumb={breadcrumb ?? [{ label: title }]} description={description} actions={actions} />
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold text-ink">{children}</h2>
      {action}
    </div>
  );
}
