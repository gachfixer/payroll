import { forbidden, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { getEmployee } from "@/lib/employees/repository";
import { num, periodLabel } from "@/lib/format";
import { getOrganisation } from "@/lib/org/repository";
import { p9Rows } from "@/lib/payroll/repository";
import { DocHeader } from "../../../DocHeader";
import { PrintToolbar } from "../../../PrintButton";

export const metadata = { title: "P9 Tax Deduction Card" };

const COLS: [string, string][] = [
  ["basic_pay", "Basic salary"],
  ["benefits", "Benefits / allowances"],
  ["gross_pay", "Gross pay"],
  ["nssf_employee", "NSSF (E2)"],
  ["housing_levy_employee", "Housing levy"],
  ["shif", "SHIF"],
  ["taxable_pay", "Chargeable pay"],
  ["paye_before_relief", "Tax charged"],
  ["personal_relief", "Personal relief"],
  ["paye", "PAYE tax"],
];

export default async function P9PrintPage({ params }: PageProps<"/print/p9/[employeeId]/[year]">) {
  const { employeeId: idParam, year: yearParam } = await params;
  const user = await getCurrentUser();
  const employeeId = Number(idParam);
  const year = Number(yearParam);
  if (employeeId !== user.employeeId && !can(user.role, "payroll.view")) forbidden();
  const [employee, rows, org] = await Promise.all([getEmployee(employeeId), p9Rows(employeeId, year), getOrganisation()]);
  if (!employee || !Number.isInteger(year)) notFound();
  const total = (k: string) => rows.reduce((n, r) => n + Number(r[k]), 0);

  return (
    <>
      <PrintToolbar title={`P9 · ${employee.first_name} ${employee.last_name} · ${year}`} />
      <article className="mx-auto my-6 max-w-6xl rounded-xl bg-white p-8 text-xs text-ink shadow-sm print:my-0 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <DocHeader org={org} title="P9A Tax Deduction Card" subtitle={`Year of income ${year}`} />
        <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-4">
          {[
            ["Employee", `${employee.first_name} ${employee.last_name}`],
            ["Employee PIN", employee.kra_pin],
            ["Employer PIN", org.kra_pin],
            ["Employee no.", employee.employee_no],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
              <dd className="font-medium">{v || "—"}</dd>
            </div>
          ))}
        </dl>
        {rows.length === 0 ? (
          <p className="mt-8 text-center text-sm text-slate-600">No approved payroll records for {year}.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Month</th>
                  {COLS.map(([, l]) => (
                    <th key={l} className="border border-slate-300 px-2 py-1.5 text-right">
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.period}>
                    <td className="border border-slate-300 px-2 py-1">{periodLabel(r.period)}</td>
                    {COLS.map(([k]) => (
                      <td key={k} className="border border-slate-300 px-2 py-1 text-right tabular-nums">
                        {num(r[k])}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold">
                  <td className="border border-slate-300 px-2 py-1.5">Totals</td>
                  {COLS.map(([k]) => (
                    <td key={k} className="border border-slate-300 px-2 py-1.5 text-right tabular-nums">
                      {num(total(k))}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-6 text-xs text-slate-500">
          Generated from approved payroll records. Chargeable pay is gross pay less NSSF, SHIF and Affordable Housing Levy as
          allowable deductions. Verify against KRA iTax before filing.
        </p>
      </article>
    </>
  );
}
