import Link from "next/link";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  /** Trail after "Home"; the last entry is the current page. */
  breadcrumb: { label: string; href?: string }[];
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, breadcrumb, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[30px]">{title}</h1>
        <nav aria-label="Breadcrumb" className="mt-1">
          <ol className="flex flex-wrap items-center gap-1.5 text-[15px] text-slate-600">
            <li>
              <Link href="/dashboard" className="hover:text-brand hover:underline">
                Home
              </Link>
            </li>
            {breadcrumb.map((crumb, i) => {
              const last = i === breadcrumb.length - 1;
              return (
                <li key={crumb.label} className="flex items-center gap-1.5">
                  <span aria-hidden>/</span>
                  {crumb.href && !last ? (
                    <Link href={crumb.href} className="hover:text-brand hover:underline">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current={last ? "page" : undefined}>{crumb.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        {description && <p className="mt-2 text-[15px] text-slate-600 sm:text-base">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
