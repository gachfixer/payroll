import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, Building2, Calculator, Eye, FileSpreadsheet, Landmark, Trash2, Users, Wallet } from "lucide-react";
import {
  addAdjustmentAction,
  approveRunAction,
  deleteAdjustmentAction,
  deleteRunAction,
  markPaidAction,
  processRunAction,
  rejectRunAction,
  reopenRunAction,
} from "@/components/payroll/run-actions";
import { RunStatusSteps } from "@/components/payroll/RunStatusSteps";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass, Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { requirePermission } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { listEmployees } from "@/lib/employees/repository";
import { formatDate, formatDateTime, money, num, periodLabel } from "@/lib/format";
import { departmentCost, getRun, listAdjustments, runPayslips } from "@/lib/payroll/repository";

export const metadata = { title: "Payroll Run" };

const EXPORTS = [
  ["register", "Payroll register"],
  ["bank", "Bank / M-Pesa schedule"],
  ["paye", "PAYE (P10) schedule"],
  ["nssf", "NSSF schedule"],
  ["shif", "SHIF schedule"],
  ["ahl", "Housing levy schedule"],
] as const;

export default async function PayrollRunPage({ params }: PageProps<"/payroll/[id]">) {
  const user = await requirePermission("payroll.view");
  const id = Number((await params).id);
  const run = Number.isInteger(id) ? await getRun(id) : null;
  if (!run) notFound();
  const [slips, adjustments, depts] = await Promise.all([runPayslips(id), listAdjustments(id), departmentCost(id)]);
  const canProcess = can(user.role, "payroll.process");
  const canApprove = can(user.role, "payroll.approve") && run.processed_by !== user.id;
  const editable = run.status === "draft" || run.status === "processed";
  const title = `${periodLabel(run.period)} Payroll`;
  const lowNet = slips.filter((p) => Number(p.net_pay) < Number(p.gross_pay) / 3);
  const employees = canProcess && editable ? await listEmployees() : [];

  return (
    <Page
      title={title}
      breadcrumb={[{ label: "Payroll Runs", href: "/payroll" }, { label: periodLabel(run.period) }]}
      actions={<StatusBadge status={run.status} />}
    >
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <RunStatusSteps status={run.status} />
        <p className="text-sm text-slate-600">
          {run.processed_by_name && <>Processed by {run.processed_by_name} ({formatDateTime(run.processed_at)}) · </>}
          {run.approved_by_name && <>Approved by {run.approved_by_name} ({formatDateTime(run.approved_at)}) · </>}
          {run.paid_by_name && <>Paid {formatDate(run.payment_date)} · </>}
          Created by {run.created_by_name ?? "—"}
        </p>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard icon={Users} label="Employees" value={run.employees} />
        <StatCard icon={Wallet} tone="purple" label="Gross pay" value={money(run.gross, { whole: true })} />
        <StatCard icon={Landmark} tone="red" label="PAYE" value={money(run.paye, { whole: true })} />
        <StatCard icon={Banknote} tone="green" label="Net pay" value={money(run.net, { whole: true })} />
        <StatCard icon={Building2} tone="amber" label="Total employer cost" value={money(run.employer_cost, { whole: true })} sub="Gross + employer NSSF & levy" />
      </div>

      {/* Workflow actions for this user and status */}
      <Card className="p-4 sm:p-5">
        <SectionTitle>Actions</SectionTitle>
        <div className="flex flex-wrap items-start gap-3">
          {canProcess && editable && (
            <ActionForm action={processRunAction}>
              <input type="hidden" name="id" value={run.id} />
              <SubmitButton>
                <Calculator className="size-4" aria-hidden /> {run.status === "draft" && slips.length === 0 ? "Calculate payroll" : "Recalculate"}
              </SubmitButton>
            </ActionForm>
          )}
          {run.status === "processed" && canApprove && (
            <>
              <ActionForm action={approveRunAction}>
                <input type="hidden" name="id" value={run.id} />
                <SubmitButton variant="success">Approve payroll</SubmitButton>
              </ActionForm>
              <ActionForm action={rejectRunAction} className="flex gap-2">
                <input type="hidden" name="id" value={run.id} />
                <Input name="reason" required placeholder="Reason to return" aria-label="Reason for returning the payroll" className="py-2 text-sm" />
                <SubmitButton variant="secondary">Return to draft</SubmitButton>
              </ActionForm>
            </>
          )}
          {run.status === "processed" && can(user.role, "payroll.approve") && run.processed_by === user.id && (
            <p className="text-sm text-amber-700">You processed this payroll, so another approver must sign it off.</p>
          )}
          {run.status === "processed" && !can(user.role, "payroll.approve") && (
            <p className="self-center text-sm text-slate-600">Waiting for approval by a manager or administrator.</p>
          )}
          {run.status === "approved" && canProcess && (
            <>
              <ActionForm action={markPaidAction} className="flex items-end gap-2">
                <input type="hidden" name="id" value={run.id} />
                <Field label="Payment date" htmlFor="paid-date">
                  <Input id="paid-date" name="payment_date" type="date" defaultValue={run.payment_date ?? ""} />
                </Field>
                <SubmitButton variant="success">Mark as paid</SubmitButton>
              </ActionForm>
              <ActionForm action={reopenRunAction}>
                <input type="hidden" name="id" value={run.id} />
                <ConfirmButton confirmLabel="Reopen as draft" variant="secondary">
                  Reopen
                </ConfirmButton>
              </ActionForm>
            </>
          )}
          {canProcess && editable && (
            <ActionForm action={deleteRunAction}>
              <input type="hidden" name="id" value={run.id} />
              <ConfirmButton confirmLabel="Delete this run">
                <Trash2 className="size-4" aria-hidden /> Delete run
              </ConfirmButton>
            </ActionForm>
          )}
          {run.status === "paid" && <p className="self-center text-sm text-slate-600">This payroll is paid and locked.</p>}
        </div>
        {slips.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="mb-2 text-sm font-semibold text-ink">Export (CSV)</p>
            <div className="flex flex-wrap gap-2">
              {EXPORTS.map(([type, label]) => (
                <a key={type} href={`/api/payroll/${run.id}/export?type=${type}`} className={buttonClass("secondary", "sm")}>
                  <FileSpreadsheet className="size-4" aria-hidden /> {label}
                </a>
              ))}
            </div>
          </div>
        )}
      </Card>

      {lowNet.length > 0 && (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {lowNet.length} employee(s) take home less than a third of gross pay: {lowNet.map((p) => p.employee_name).join(", ")}. Review their deductions before
          approval.
        </p>
      )}

      {(adjustments.length > 0 || (canProcess && editable)) && (
        <div className={`grid gap-4 ${canProcess && editable ? "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
          <Card className="p-4 sm:p-5">
            <SectionTitle>One-off adjustments</SectionTitle>
            {adjustments.length === 0 ? (
              <EmptyState title="No adjustments">Use adjustments for overtime, bonuses, arrears, advances recovered and similar one-off items.</EmptyState>
            ) : (
              <Table minWidth={520}>
                <THead>
                  <Th>Employee</Th>
                  <Th>Item</Th>
                  <Th className="text-right">Amount</Th>
                  <Th className="text-right" />
                </THead>
                <TBody>
                  {adjustments.map((a) => (
                    <tr key={a.id}>
                      <Td>{a.employee_name}</Td>
                      <Td>
                        {a.name}{" "}
                        <span className="text-xs text-muted">
                          ({a.kind}
                          {a.kind === "earning" && !a.taxable ? ", non-taxable" : ""})
                        </span>
                      </Td>
                      <Td className={`text-right ${a.kind === "deduction" ? "text-red-600" : ""}`}>
                        {a.kind === "deduction" ? "−" : "+"}
                        {money(a.amount)}
                      </Td>
                      <Td className="text-right">
                        {canProcess && editable && (
                          <ActionForm action={deleteAdjustmentAction} quiet>
                            <input type="hidden" name="run_id" value={run.id} />
                            <input type="hidden" name="id" value={a.id} />
                            <ConfirmButton size="sm" confirmLabel="Remove">
                              Remove
                            </ConfirmButton>
                          </ActionForm>
                        )}
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
          {canProcess && editable && (
            <Card className="h-fit p-4 sm:p-5">
              <SectionTitle>Add adjustment</SectionTitle>
              <ActionForm action={addAdjustmentAction} resetOnSuccess className="space-y-3">
                <input type="hidden" name="run_id" value={run.id} />
                <Field label="Employee" htmlFor="adj-emp">
                  <Select id="adj-emp" name="employee_id" required defaultValue="">
                    <option value="" disabled>
                      Select employee
                    </option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.employee_no})
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Type" htmlFor="adj-kind">
                    <Select id="adj-kind" name="kind" defaultValue="earning">
                      <option value="earning">Earning</option>
                      <option value="deduction">Deduction</option>
                    </Select>
                  </Field>
                  <Field label="Amount (KSh)" htmlFor="adj-amount">
                    <Input id="adj-amount" name="amount" type="number" min="0.01" step="0.01" required />
                  </Field>
                </div>
                <Field label="Description" htmlFor="adj-name">
                  <Input id="adj-name" name="name" required placeholder="e.g. Overtime, Bonus, Advance recovery" />
                </Field>
                <Checkbox name="taxable" defaultChecked label="Taxable (earnings only)" />
                <SubmitButton>Add adjustment</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <SectionTitle>Payroll register ({slips.length})</SectionTitle>
        {slips.length === 0 ? (
          <EmptyState title="Not calculated yet">{canProcess ? "Use Calculate payroll to generate payslips." : "The payroll officer has not calculated this run yet."}</EmptyState>
        ) : (
          <Table minWidth={1200}>
            <THead>
              <Th>Employee</Th>
              <Th className="text-right">Days</Th>
              <Th className="text-right">Basic</Th>
              <Th className="text-right">Gross</Th>
              <Th className="text-right">NSSF</Th>
              <Th className="text-right">SHIF</Th>
              <Th className="text-right">Housing</Th>
              <Th className="text-right">PAYE</Th>
              <Th className="text-right">Other ded.</Th>
              <Th className="text-right">Net pay</Th>
              <Th className="text-right">Slip</Th>
            </THead>
            <TBody>
              {slips.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <Td>
                    <p className="font-medium text-ink">{p.employee_name}</p>
                    <p className="text-xs text-muted">
                      {p.employee_no} · {p.department ?? "—"}
                    </p>
                  </Td>
                  <Td className="text-right">
                    {Number(p.days_payable)}/{p.days_in_period}
                  </Td>
                  <Td className="text-right">{num(p.basic_pay)}</Td>
                  <Td className="text-right">{num(p.gross_pay)}</Td>
                  <Td className="text-right">{num(p.nssf_employee)}</Td>
                  <Td className="text-right">{num(p.shif)}</Td>
                  <Td className="text-right">{num(p.housing_levy_employee)}</Td>
                  <Td className="text-right">{num(p.paye)}</Td>
                  <Td className="text-right">{num(p.other_deductions)}</Td>
                  <Td className="text-right font-bold">{num(p.net_pay)}</Td>
                  <Td className="text-right">
                    <Link href={`/print/payslip/${p.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" aria-label={`Payslip for ${p.employee_name}`}>
                      <Eye className="size-4" aria-hidden /> View
                    </Link>
                  </Td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold">
                <Td>Totals</Td>
                <Td />
                <Td className="text-right">{num(slips.reduce((n, p) => n + Number(p.basic_pay), 0))}</Td>
                <Td className="text-right">{num(run.gross)}</Td>
                <Td className="text-right">{num(slips.reduce((n, p) => n + Number(p.nssf_employee), 0))}</Td>
                <Td className="text-right">{num(run.shif)}</Td>
                <Td className="text-right">{num(slips.reduce((n, p) => n + Number(p.housing_levy_employee), 0))}</Td>
                <Td className="text-right">{num(run.paye)}</Td>
                <Td className="text-right">{num(slips.reduce((n, p) => n + Number(p.other_deductions), 0))}</Td>
                <Td className="text-right">{num(run.net)}</Td>
                <Td />
              </tr>
            </TBody>
          </Table>
        )}
      </Card>

      {depts.length > 0 && (
        <Card className="p-4 sm:p-5">
          <SectionTitle>Cost by department</SectionTitle>
          <Table minWidth={560}>
            <THead>
              <Th>Department</Th>
              <Th className="text-right">Employees</Th>
              <Th className="text-right">Gross</Th>
              <Th className="text-right">Net</Th>
              <Th className="text-right">Employer cost</Th>
            </THead>
            <TBody>
              {depts.map((d) => (
                <tr key={d.department}>
                  <Td>{d.department}</Td>
                  <Td className="text-right">{d.employees}</Td>
                  <Td className="text-right">{money(d.gross, { whole: true })}</Td>
                  <Td className="text-right">{money(d.net, { whole: true })}</Td>
                  <Td className="text-right font-semibold">{money(d.cost, { whole: true })}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </Page>
  );
}
