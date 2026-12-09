import Link from "next/link";
import { Banknote, Building2, Landmark, Wallet } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { todayIso } from "@/lib/dates";
import { headcountByDepartment } from "@/lib/employees/repository";
import { money, num, periodLabel } from "@/lib/format";
import { departmentCost, monthlyTotals } from "@/lib/payroll/repository";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  await requirePermission("reports.view");
  const sp = await searchParams;
  const thisYear = Number(todayIso().slice(0, 4));
  const year = Number(sp.year) || thisYear;
  const months = await monthlyTotals(year);
  const final = months.filter((m) => m.status === "approved" || m.status === "paid");
  const total = (k: string) => final.reduce((n, m) => n + Number(m[k]), 0);
  const lastFinal = final[final.length - 1];
  const [depts, headcount] = await Promise.all([lastFinal ? departmentCost(Number(lastFinal.id)) : Promise.resolve([]), headcountByDepartment()]);
  const maxGross = Math.max(1, ...months.map((m) => Number(m.gross)));
  const maxHead = Math.max(1, ...headcount.map((h) => h.count));

  return (
    <Page title="Reports" description="Payroll cost, statutory remittances and workforce summaries.">
      <TabLinks label="Year" tabs={[thisYear - 1, thisYear].map((y) => ({ href: `/reports?year=${y}`, label: String(y), active: y === year }))} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={Wallet} tone="purple" label={`Gross pay ${year}`} value={money(total("gross"), { whole: true })} sub={`${final.length} approved months`} />
        <StatCard icon={Banknote} tone="green" label={`Net pay ${year}`} value={money(total("net"), { whole: true })} />
        <StatCard icon={Landmark} tone="red" label="Statutory remittances" value={money(total("paye") + total("nssf_ee") + total("nssf_er") + total("shif") + total("ahl_ee") + total("ahl_er"), { whole: true })} sub="PAYE, NSSF, SHIF, levy" />
        <StatCard icon={Building2} tone="amber" label="Total employer cost" value={money(total("employer_cost"), { whole: true })} />
      </div>

      <Card className="p-4 sm:p-5">
        <SectionTitle>Monthly payroll summary · {year}</SectionTitle>
        {months.length === 0 ? (
          <EmptyState title={`No payroll for ${year}`} />
        ) : (
          <Table minWidth={1000}>
            <THead>
              <Th>Month</Th>
              <Th>Status</Th>
              <Th className="text-right">Staff</Th>
              <Th className="w-56">Gross pay</Th>
              <Th className="text-right">Net pay</Th>
              <Th className="text-right">Other ded.</Th>
              <Th className="text-right">Employer cost</Th>
            </THead>
            <TBody>
              {months.map((m) => (
                <tr key={m.period}>
                  <Td>
                    <Link href={`/payroll/${m.id}`} className="font-semibold text-brand hover:underline">
                      {periodLabel(m.period)}
                    </Link>
                  </Td>
                  <Td>
                    <StatusBadge status={m.status} />
                  </Td>
                  <Td className="text-right">{m.employees}</Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-full bg-slate-100" aria-hidden>
                        <div className="h-2 rounded-full bg-brand" style={{ width: `${(Number(m.gross) / maxGross) * 100}%` }} />
                      </div>
                      <span className="w-24 text-right tabular-nums">{num(m.gross)}</span>
                    </div>
                  </Td>
                  <Td className="text-right">{num(m.net)}</Td>
                  <Td className="text-right">{num(m.other)}</Td>
                  <Td className="text-right font-semibold">{num(m.employer_cost)}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle>Statutory remittance schedule · {year}</SectionTitle>
        <p className="mb-3 text-sm text-muted">Approved and paid months only. Remit by the 9th of the following month (PAYE, SHIF, housing levy and NSSF).</p>
        {final.length === 0 ? (
          <EmptyState title="No approved payrolls yet" />
        ) : (
          <Table minWidth={900}>
            <THead>
              <Th>Month</Th>
              <Th className="text-right">PAYE</Th>
              <Th className="text-right">NSSF (employee)</Th>
              <Th className="text-right">NSSF (employer)</Th>
              <Th className="text-right">SHIF</Th>
              <Th className="text-right">Housing levy (both)</Th>
              <Th className="text-right">Total</Th>
            </THead>
            <TBody>
              {final.map((m) => {
                const t = ["paye", "nssf_ee", "nssf_er", "shif", "ahl_ee", "ahl_er"].reduce((n, k) => n + Number(m[k]), 0);
                return (
                  <tr key={m.period}>
                    <Td>{periodLabel(m.period)}</Td>
                    <Td className="text-right">{num(m.paye)}</Td>
                    <Td className="text-right">{num(m.nssf_ee)}</Td>
                    <Td className="text-right">{num(m.nssf_er)}</Td>
                    <Td className="text-right">{num(m.shif)}</Td>
                    <Td className="text-right">{num(Number(m.ahl_ee) + Number(m.ahl_er))}</Td>
                    <Td className="text-right font-semibold">{num(t)}</Td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50 font-bold">
                <Td>Total</Td>
                <Td className="text-right">{num(total("paye"))}</Td>
                <Td className="text-right">{num(total("nssf_ee"))}</Td>
                <Td className="text-right">{num(total("nssf_er"))}</Td>
                <Td className="text-right">{num(total("shif"))}</Td>
                <Td className="text-right">{num(total("ahl_ee") + total("ahl_er"))}</Td>
                <Td className="text-right">{num(total("paye") + total("nssf_ee") + total("nssf_er") + total("shif") + total("ahl_ee") + total("ahl_er"))}</Td>
              </tr>
            </TBody>
          </Table>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionTitle>Cost by department{lastFinal ? ` · ${periodLabel(lastFinal.period)}` : ""}</SectionTitle>
          {depts.length === 0 ? (
            <EmptyState title="No approved payroll yet" />
          ) : (
            <Table minWidth={480}>
              <THead>
                <Th>Department</Th>
                <Th className="text-right">Staff</Th>
                <Th className="text-right">Gross</Th>
                <Th className="text-right">Employer cost</Th>
              </THead>
              <TBody>
                {depts.map((d) => (
                  <tr key={d.department}>
                    <Td>{d.department}</Td>
                    <Td className="text-right">{d.employees}</Td>
                    <Td className="text-right">{money(d.gross, { whole: true })}</Td>
                    <Td className="text-right font-semibold">{money(d.cost, { whole: true })}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionTitle>Headcount by department</SectionTitle>
          <ul className="space-y-3">
            {headcount.map((h) => (
              <li key={h.name} className="grid grid-cols-[10rem_1fr_2.5rem] items-center gap-3 text-sm">
                <span className="truncate text-ink">{h.name}</span>
                <span className="h-2 rounded-full bg-slate-100" aria-hidden>
                  <span className="block h-2 rounded-full bg-brand" style={{ width: `${(h.count / maxHead) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{h.count}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}
