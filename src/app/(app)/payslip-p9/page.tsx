import Link from "next/link";
import { Download, Eye, FileText, Layers, MinusCircle, ShieldCheck, Wallet, CalendarDays } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requireEmployee } from "@/lib/auth/current";
import { todayIso } from "@/lib/dates";
import { money, periodLabel } from "@/lib/format";
import { employeePayslips, p9Rows, payslipYears } from "@/lib/payroll/repository";

export const metadata = { title: "Payslip & P9" };

export default async function PayslipP9Page({ searchParams }: PageProps<"/payslip-p9">) {
  const user = await requireEmployee();
  const sp = await searchParams;
  const tab = sp.tab === "p9" ? "p9" : "payslips";
  const years = await payslipYears(user.employeeId);
  const currentYear = Number(todayIso().slice(0, 4));
  const year = Number(sp.year) || years[0] || currentYear;

  return (
    <Page title="Payslip & P9" description="View and download your payslips and annual P9 tax documents.">
      <TabLinks
        label="Documents"
        tabs={[
          { href: `/payslip-p9?year=${year}`, label: "Payslips", icon: FileText, active: tab === "payslips" },
          { href: `/payslip-p9?tab=p9&year=${year}`, label: "P9", icon: Download, active: tab === "p9" },
        ]}
      />
      {tab === "payslips" ? (
        <Payslips employeeId={user.employeeId} year={year} years={years} />
      ) : (
        <P9 employeeId={user.employeeId} year={year} years={years} />
      )}
    </Page>
  );
}

function YearPicker({ years, year, tab }: { years: number[]; year: number; tab: string }) {
  if (years.length <= 1) return null;
  return (
    <TabLinks
      label="Year"
      tabs={years.map((y) => ({ href: `/payslip-p9?${tab === "p9" ? "tab=p9&" : ""}year=${y}`, label: String(y), active: y === year }))}
    />
  );
}

async function Payslips({ employeeId, year, years }: { employeeId: number; year: number; years: number[] }) {
  const slips = await employeePayslips(employeeId, year);
  const latest = slips[0];
  return (
    <>
      <YearPicker years={years} year={year} tab="payslips" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Latest net pay" value={latest ? money(latest.net_pay, { whole: true }) : "—"} sub={latest ? periodLabel(latest.period) : undefined} />
        <StatCard icon={Layers} tone="purple" label="Gross salary" value={latest ? money(latest.gross_pay, { whole: true }) : "—"} sub={latest ? periodLabel(latest.period) : undefined} />
        <StatCard icon={MinusCircle} tone="red" label="Total deductions" value={latest ? money(latest.total_deductions, { whole: true }) : "—"} sub={latest ? periodLabel(latest.period) : undefined} />
        <StatCard icon={FileText} tone="teal" label="Payslips available" value={slips.length} sub={`for ${year}`} />
      </div>
      <Card className="p-4 sm:p-5">
        <SectionTitle>Payslip history</SectionTitle>
        {slips.length === 0 ? (
          <EmptyState title={`No payslips for ${year}`}>Payslips appear here once the payroll for the month has been approved.</EmptyState>
        ) : (
          <Table minWidth={760}>
            <THead>
              <Th>Month</Th>
              <Th className="text-right">Gross salary</Th>
              <Th className="text-right">Total deductions</Th>
              <Th className="text-right">Net pay</Th>
              <Th>Status</Th>
              <Th className="text-right">Action</Th>
            </THead>
            <TBody>
              {slips.map((s) => (
                <tr key={s.id}>
                  <Td className="font-medium">{periodLabel(s.period)}</Td>
                  <Td className="text-right">{money(s.gross_pay)}</Td>
                  <Td className="text-right">{money(s.total_deductions)}</Td>
                  <Td className="text-right font-bold">{money(s.net_pay)}</Td>
                  <Td>
                    <StatusBadge status={s.run_status} />
                  </Td>
                  <Td className="text-right">
                    <span className="inline-flex gap-2">
                      <Link href={`/print/payslip/${s.id}`} className={buttonClass("secondary", "sm")}>
                        <Eye className="size-4" aria-hidden /> View
                      </Link>
                      <Link href={`/print/payslip/${s.id}`} className={buttonClass("secondary", "sm")} aria-label={`Download payslip for ${periodLabel(s.period)}`}>
                        <Download className="size-4" aria-hidden /> Download
                      </Link>
                    </span>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}

async function P9({ employeeId, year, years }: { employeeId: number; year: number; years: number[] }) {
  const history = await Promise.all(
    years.map(async (y) => {
      const rows = await p9Rows(employeeId, y);
      const sum = (k: string) => rows.reduce((n, r) => n + Number(r[k]), 0);
      return { year: y, months: rows.length, gross: sum("gross_pay"), paye: sum("paye"), other: sum("nssf_employee") + sum("shif") + sum("housing_levy_employee") };
    }),
  );
  const selected = history.find((h) => h.year === year);
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={FileText} label="P9 Tax Deduction Card" value="Annual PAYE" sub="Statement of pay and tax" />
        <StatCard icon={CalendarDays} tone="teal" label="Latest P9 year" value={years[0] ?? "—"} />
        <StatCard icon={ShieldCheck} tone="green" label="Status" value={selected?.months ? "Available" : "Not available"} sub={selected?.months ? `${selected.months} months recorded` : undefined} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionTitle>Download P9</SectionTitle>
          <YearPicker years={years} year={year} tab="p9" />
          <p className="mt-3 rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-700">
            {selected?.months
              ? `Your P9 for ${year} covers ${selected.months} month${selected.months === 1 ? "" : "s"} of approved payroll${year === Number(todayIso().slice(0, 4)) ? " so far" : ""}.`
              : `There are no approved payroll records for ${year}.`}
          </p>
          {selected?.months ? (
            <Link href={`/print/p9/${employeeId}/${year}`} className={`${buttonClass("primary")} mt-4 w-full`}>
              <Download className="size-4" aria-hidden /> Download P9 ({year})
            </Link>
          ) : null}
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionTitle>About the P9</SectionTitle>
          <p className="text-sm text-slate-700">
            The P9 Tax Deduction Card is an annual summary of your pay, benefits and PAYE tax deductions for the selected year. Use it
            to file your annual income tax return on KRA iTax.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>Shows your total gross pay for the year</li>
            <li>Details statutory deductions (PAYE, NSSF, SHIF, Housing Levy)</li>
            <li>Shows personal relief applied each month</li>
          </ul>
        </Card>
      </div>
      <Card className="p-4 sm:p-5">
        <SectionTitle>P9 history</SectionTitle>
        {history.length === 0 ? (
          <EmptyState title="No P9 records yet" />
        ) : (
          <Table>
            <THead>
              <Th>Tax year</Th>
              <Th className="text-right">Gross pay (KES)</Th>
              <Th className="text-right">Total PAYE (KES)</Th>
              <Th className="text-right">Other statutory (KES)</Th>
              <Th className="text-right">Action</Th>
            </THead>
            <TBody>
              {history.map((h) => (
                <tr key={h.year}>
                  <Td className="font-medium">{h.year}</Td>
                  <Td className="text-right">{money(h.gross, { prefix: false })}</Td>
                  <Td className="text-right">{money(h.paye, { prefix: false })}</Td>
                  <Td className="text-right">{money(h.other, { prefix: false })}</Td>
                  <Td className="text-right">
                    <Link href={`/print/p9/${employeeId}/${h.year}`} className={buttonClass("secondary", "sm")}>
                      <Download className="size-4" aria-hidden /> Download
                    </Link>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
