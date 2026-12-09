import { forbidden, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { formatDate, money, num, periodLabel } from "@/lib/format";
import { getOrganisation } from "@/lib/org/repository";
import { getPayslip } from "@/lib/payroll/repository";
import { DocHeader } from "../../DocHeader";
import { PrintToolbar } from "../../PrintButton";

export const metadata = { title: "Payslip" };

export default async function PayslipPrintPage({ params }: PageProps<"/print/payslip/[id]">) {
  const user = await getCurrentUser();
  const slip = await getPayslip(Number((await params).id));
  if (!slip) notFound();
  const own = slip.employee_id === user.employeeId && (slip.run_status === "approved" || slip.run_status === "paid");
  if (!own && !can(user.role, "payroll.view")) forbidden();
  const org = await getOrganisation();

  const earnings = slip.lines.filter((l) => l.kind === "earning");
  const statutory = slip.lines.filter((l) => l.kind === "statutory");
  const other = slip.lines.filter((l) => l.kind === "deduction");
  const employer = slip.lines.filter((l) => l.kind === "employer");
  const row = (name: string, amount: number | string, bold = false) => (
    <tr key={name} className={bold ? "font-bold" : ""}>
      <td className="py-1.5 pr-3">{name}</td>
      <td className="py-1.5 text-right tabular-nums">{num(amount)}</td>
    </tr>
  );

  return (
    <>
      <PrintToolbar title={`Payslip · ${slip.employee_name} · ${periodLabel(slip.period)}`} />
      <article className="mx-auto my-6 max-w-3xl rounded-xl bg-white p-8 text-sm text-ink shadow-sm print:my-0 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <DocHeader org={org} title="Payslip" subtitle={periodLabel(slip.period)} />
        {slip.run_status !== "approved" && slip.run_status !== "paid" && (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800">DRAFT — this payroll has not been approved.</p>
        )}
        <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-1.5 sm:grid-cols-3">
          {[
            ["Employee", slip.employee_name],
            ["Employee no.", slip.employee_no],
            ["Department", slip.department],
            ["Position", slip.position],
            ["KRA PIN", slip.kra_pin],
            ["NSSF no.", slip.nssf_no],
            ["SHIF no.", slip.shif_no],
            ["Payment", slip.payment_method === "bank" ? `${slip.bank_name ?? ""} ••••${(slip.bank_account ?? "").slice(-4)}` : slip.payment_method],
            ["Pay date", formatDate(slip.payment_date)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
              <dd className="font-medium">{v || "—"}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <section>
            <h2 className="border-b border-slate-300 pb-1 font-bold uppercase tracking-wide text-navy">Earnings</h2>
            <table className="w-full">
              <tbody>
                {earnings.map((l) => row(l.name, l.amount))}
                {row("Gross pay", slip.gross_pay, true)}
              </tbody>
            </table>
          </section>
          <section>
            <h2 className="border-b border-slate-300 pb-1 font-bold uppercase tracking-wide text-navy">Deductions</h2>
            <table className="w-full">
              <tbody>
                {statutory.map((l) => row(l.name, l.amount))}
                {other.map((l) => row(l.name, l.amount))}
                {row("Total deductions", slip.total_deductions, true)}
              </tbody>
            </table>
          </section>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-xl bg-navy px-5 py-4 text-white print:border print:border-navy print:bg-white print:text-navy">
          <span className="text-base font-semibold uppercase tracking-wide">Net pay</span>
          <span className="text-2xl font-bold">{money(slip.net_pay)}</span>
        </div>

        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="border-b border-slate-300 pb-1 font-bold uppercase tracking-wide text-navy">Tax computation</h2>
            <table className="w-full">
              <tbody>
                {row("Taxable pay", slip.taxable_pay)}
                {row("Tax charged", slip.paye_before_relief)}
                {row("Personal relief", slip.personal_relief)}
                {row("PAYE", slip.paye, true)}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="border-b border-slate-300 pb-1 font-bold uppercase tracking-wide text-navy">Employer contributions</h2>
            <table className="w-full">
              <tbody>{employer.map((l) => row(l.name, l.amount))}</tbody>
            </table>
            <p className="mt-2 text-xs text-slate-500">
              Days paid: {Number(slip.days_payable)} of {slip.days_in_period}
            </p>
          </div>
        </section>
        <p className="mt-8 border-t border-slate-200 pt-3 text-center text-xs text-slate-500">
          This is a computer-generated payslip and does not require a signature. Amounts in Kenya Shillings.
        </p>
      </article>
    </>
  );
}
