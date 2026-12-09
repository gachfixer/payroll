import Link from "next/link";
import { Search } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/form";
import { Page } from "@/components/ui/Page";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { requirePermission } from "@/lib/auth/current";
import { money } from "@/lib/format";
import { salaryList } from "@/lib/payroll/repository";

export const metadata = { title: "Salary Structures" };

export default async function SalariesPage({ searchParams }: PageProps<"/payroll/salaries">) {
  await requirePermission("salaries.manage");
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().toLowerCase() : "";
  const all = await salaryList();
  const rows = search ? all.filter((r) => `${r.name} ${r.employee_no} ${r.department ?? ""}`.toLowerCase().includes(search)) : all;
  const total = (k: "basic_salary" | "allowances" | "deductions") => rows.reduce((n, r) => n + Number(r[k]), 0);

  return (
    <Page title="Salary Structures" description="Basic salary, recurring allowances and recurring deductions for each employee.">
      <Card className="p-4 sm:p-5">
        <form role="search" className="relative mb-4 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input name="q" defaultValue={search} placeholder="Search employees…" aria-label="Search employees" className="pl-10" />
        </form>
        <Table minWidth={820}>
          <THead>
            <Th>Employee</Th>
            <Th>Department</Th>
            <Th>Type</Th>
            <Th className="text-right">Basic salary</Th>
            <Th className="text-right">Allowances</Th>
            <Th className="text-right">Recurring deductions</Th>
            <Th className="text-right">Monthly gross</Th>
          </THead>
          <TBody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <Td>
                  <Link href={`/payroll/salaries/${r.id}`} className="font-semibold text-brand hover:underline">
                    {r.name}
                  </Link>
                  <p className="text-xs text-muted">{r.employee_no}</p>
                </Td>
                <Td>{r.department ?? "—"}</Td>
                <Td className="capitalize">{r.employment_type}</Td>
                <Td className="text-right">{money(r.basic_salary)}</Td>
                <Td className="text-right">{money(r.allowances)}</Td>
                <Td className="text-right text-red-600">{money(r.deductions)}</Td>
                <Td className="text-right font-semibold">{money(Number(r.basic_salary) + Number(r.allowances))}</Td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-bold">
              <Td>Totals ({rows.length})</Td>
              <Td />
              <Td />
              <Td className="text-right">{money(total("basic_salary"))}</Td>
              <Td className="text-right">{money(total("allowances"))}</Td>
              <Td className="text-right">{money(total("deductions"))}</Td>
              <Td className="text-right">{money(total("basic_salary") + total("allowances"))}</Td>
            </tr>
          </TBody>
        </Table>
      </Card>
    </Page>
  );
}
