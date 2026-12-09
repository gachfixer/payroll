import Link from "next/link";
import { Banknote, CalendarPlus, Landmark, Users, Wallet } from "lucide-react";
import { createRunAction } from "@/components/payroll/run-actions";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { addMonths, monthKeyOf, todayIso } from "@/lib/dates";
import { formatDate, money, periodLabel } from "@/lib/format";
import { listRuns } from "@/lib/payroll/repository";

export const metadata = { title: "Payroll Runs" };

export default async function PayrollPage({ searchParams }: PageProps<"/payroll">) {
  const user = await requirePermission("payroll.view");
  const sp = await searchParams;
  const thisYear = Number(todayIso().slice(0, 4));
  const year = Number(sp.year) || thisYear;
  const runs = await listRuns(year);
  const latest = runs[0];
  const ytd = runs.filter((r) => r.status === "approved" || r.status === "paid");
  const sum = (k: "gross" | "net" | "paye") => ytd.reduce((n, r) => n + Number(r[k]), 0);
  const canProcess = can(user.role, "payroll.process");
  const existing = new Set(runs.map((r) => r.period.slice(0, 7)));
  // Suggest the current month, or the next one if it already has a run.
  const thisMonth = monthKeyOf(todayIso());
  const nextMonth = existing.has(thisMonth) ? addMonths(thisMonth, 1) : thisMonth;

  return (
    <Page title="Payroll Runs" description="Monthly payroll: calculate, review, approve and pay.">
      <TabLinks
        label="Year"
        tabs={[thisYear - 1, thisYear].map((y) => ({ href: `/payroll?year=${y}`, label: String(y), active: y === year }))}
      />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={Users} label="Employees paid (latest)" value={latest?.employees ?? 0} sub={latest ? periodLabel(latest.period) : undefined} />
        <StatCard icon={Wallet} tone="purple" label={`Gross pay YTD ${year}`} value={money(sum("gross"), { whole: true })} sub={`${ytd.length} approved months`} />
        <StatCard icon={Banknote} tone="green" label={`Net pay YTD ${year}`} value={money(sum("net"), { whole: true })} />
        <StatCard icon={Landmark} tone="red" label={`PAYE YTD ${year}`} value={money(sum("paye"), { whole: true })} />
      </div>

      <div className={`grid gap-4 ${canProcess ? "xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]" : ""}`}>
        <Card className="p-4 sm:p-5">
          <SectionTitle>Payroll runs · {year}</SectionTitle>
          {runs.length === 0 ? (
            <EmptyState title={`No payroll runs for ${year}`} />
          ) : (
            <Table minWidth={860}>
              <THead>
                <Th>Month</Th>
                <Th className="text-right">Employees</Th>
                <Th className="text-right">Gross</Th>
                <Th className="text-right">Net</Th>
                <Th className="text-right">Employer cost</Th>
                <Th>Pay date</Th>
                <Th>Status</Th>
              </THead>
              <TBody>
                {runs.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td>
                      <Link href={`/payroll/${r.id}`} className="font-semibold text-brand hover:underline">
                        {periodLabel(r.period)}
                      </Link>
                    </Td>
                    <Td className="text-right">{r.employees}</Td>
                    <Td className="text-right">{money(r.gross, { whole: true })}</Td>
                    <Td className="text-right">{money(r.net, { whole: true })}</Td>
                    <Td className="text-right">{money(r.employer_cost, { whole: true })}</Td>
                    <Td className="whitespace-nowrap">{formatDate(r.payment_date)}</Td>
                    <Td>
                      <StatusBadge status={r.status} />
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
        {canProcess && (
          <Card className="h-fit p-4 sm:p-5">
            <SectionTitle>New payroll run</SectionTitle>
            <ActionForm action={createRunAction} className="space-y-3">
              <Field label="Month" htmlFor="period">
                <Input id="period" name="period" type="month" required defaultValue={nextMonth} />
              </Field>
              <Field label="Planned pay date" htmlFor="payment_date">
                <Input id="payment_date" name="payment_date" type="date" />
              </Field>
              <SubmitButton>
                <CalendarPlus className="size-4" aria-hidden /> Create run
              </SubmitButton>
            </ActionForm>
            <p className="mt-3 text-xs text-muted">
              Each month has one run. After creating it, add any one-off adjustments, then calculate. A different user must approve it before payslips are
              released.
            </p>
          </Card>
        )}
      </div>
    </Page>
  );
}
