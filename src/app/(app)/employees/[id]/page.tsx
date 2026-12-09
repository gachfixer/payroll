import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { CalendarDays, FileText, Pencil, UserRound, Wallet } from "lucide-react";
import { EmployeeFormFields } from "@/components/employees/EmployeeForm";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DetailList } from "@/components/ui/DetailList";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { formatRate } from "@/lib/attendance/classify";
import { getAttendanceRange } from "@/lib/attendance/repository";
import { requirePermission } from "@/lib/auth/current";
import { can, ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { departmentScope } from "@/lib/auth/scope";
import { addMonths, monthKeyOf, todayIso } from "@/lib/dates";
import { getEmployee, workPolicy } from "@/lib/employees/repository";
import { formatDate, initials, money, periodLabel } from "@/lib/format";
import { leaveBalances, listLeaveRequests } from "@/lib/leave/repository";
import { orgLookups } from "@/lib/org/repository";
import { employeePayslips, getEmployeePayItems } from "@/lib/payroll/repository";
import { updateEmployeeAction } from "../actions";

export const metadata = { title: "Employee" };

export default async function EmployeePage({ params, searchParams }: PageProps<"/employees/[id]">) {
  const user = await requirePermission("employees.view");
  const id = Number((await params).id);
  const { tab: tabParam } = await searchParams;
  const e = Number.isInteger(id) ? await getEmployee(id) : null;
  if (!e) notFound();
  const scope = departmentScope(user);
  if (scope && (e.department_id === null || !scope.includes(e.department_id))) forbidden();

  const canManage = can(user.role, "employees.manage");
  const canPay = can(user.role, "payroll.view") || can(user.role, "salaries.manage");
  const tabs = [
    { id: "overview", label: "Overview", icon: UserRound },
    ...(canManage ? [{ id: "edit", label: "Edit details", icon: Pencil }] : []),
    { id: "leave", label: "Leave & attendance", icon: CalendarDays },
    ...(canPay ? [{ id: "pay", label: "Pay & payslips", icon: Wallet }] : []),
  ];
  const tab = tabs.some((t) => t.id === tabParam) ? (tabParam as string) : "overview";
  const name = `${e.first_name} ${e.last_name}`;

  return (
    <Page title={name} breadcrumb={[{ label: "Employees", href: "/employees" }, { label: name }]}>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <span className="grid size-16 place-items-center rounded-full bg-navy text-xl font-bold text-white">{initials(name)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold text-ink">{name}</p>
          <p className="text-slate-600">
            {e.position ?? "—"} · {e.department ?? "—"} · {e.branch ?? "—"}
          </p>
          <p className="text-sm text-muted">
            {e.employee_no} · Joined {formatDate(e.date_joined)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={e.status} />
          <Badge tone="blue">{e.employment_type}</Badge>
          {e.user_role ? <Badge tone="purple">Login: {ROLE_LABELS[e.user_role as Role]}</Badge> : <Badge>No login</Badge>}
        </div>
      </Card>

      <TabLinks label="Employee sections" tabs={tabs.map((t) => ({ href: `/employees/${id}?tab=${t.id}`, label: t.label, icon: t.icon, active: t.id === tab }))} />

      {tab === "overview" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="p-5">
            <SectionTitle>Personal</SectionTitle>
            <DetailList
              items={[
                ["Email", e.email],
                ["Phone", e.phone],
                ["Gender", e.gender],
                ["Date of birth", formatDate(e.date_of_birth)],
                ["National ID", e.national_id],
                ["Address", e.address],
                ["Next of kin", e.next_of_kin_name],
                ["Next of kin phone", e.next_of_kin_phone],
              ]}
            />
          </Card>
          <Card className="p-5">
            <SectionTitle>Employment & statutory</SectionTitle>
            <DetailList
              items={[
                ["Contract end", formatDate(e.contract_end_date)],
                ["Termination date", formatDate(e.termination_date)],
                ["KRA PIN", e.kra_pin],
                ["NSSF no.", e.nssf_no],
                ["SHIF no.", e.shif_no],
                ["Payment", e.payment_method === "bank" ? `${e.bank_name ?? ""} · ${e.bank_account ?? ""}` : e.payment_method === "mpesa" ? `M-Pesa ${e.mpesa_phone ?? ""}` : "Cash"],
                ["Working hours", `${e.work_start.slice(0, 5)} – ${e.work_end.slice(0, 5)} (+${e.late_grace_minutes} min grace)`],
                ["System login", e.user_email ? `${e.user_email}${e.user_active ? "" : " (deactivated)"}` : "None"],
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "edit" && canManage && (
        <ActionForm action={updateEmployeeAction}>
          <input type="hidden" name="id" value={e.id} />
          <EmployeeFormFields employee={e} lookups={await orgLookups()} />
          <div className="mt-4 flex justify-end">
            <SubmitButton>Save changes</SubmitButton>
          </div>
        </ActionForm>
      )}

      {tab === "leave" && <LeaveAndAttendance employeeId={e.id} policy={workPolicy(e)} />}
      {tab === "pay" && canPay && <PayTab employeeId={e.id} basic={e.basic_salary} canEdit={can(user.role, "salaries.manage")} />}
    </Page>
  );
}

async function LeaveAndAttendance({ employeeId, policy }: { employeeId: number; policy: ReturnType<typeof workPolicy> }) {
  const today = todayIso();
  const to = monthKeyOf(today);
  const from = addMonths(to, -5);
  const [balances, requests, months] = await Promise.all([
    leaveBalances(employeeId, Number(today.slice(0, 4))),
    listLeaveRequests({ employeeId }),
    getAttendanceRange({ id: employeeId, policy }, from, to),
  ]);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card className="p-5">
        <SectionTitle>Leave balances ({today.slice(0, 4)})</SectionTitle>
        <Table minWidth={420}>
          <THead>
            <Th>Type</Th>
            <Th className="text-right">Entitled</Th>
            <Th className="text-right">Taken</Th>
            <Th className="text-right">Pending</Th>
            <Th className="text-right">Available</Th>
          </THead>
          <TBody>
            {balances.map((b) => (
              <tr key={b.id}>
                <Td>{b.name}</Td>
                <Td className="text-right">{b.days_per_year}</Td>
                <Td className="text-right">{b.taken}</Td>
                <Td className="text-right">{b.pending}</Td>
                <Td className="text-right font-semibold">{b.available}</Td>
              </tr>
            ))}
          </TBody>
        </Table>
        <h3 className="mb-2 mt-5 font-bold text-ink">Recent leave requests</h3>
        <ul className="divide-y divide-slate-100 text-sm">
          {requests.slice(0, 5).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {r.leave_type} · {formatDate(r.start_date)} – {formatDate(r.end_date)} ({Number(r.days)} d)
              </span>
              <StatusBadge status={r.status} />
            </li>
          ))}
          {requests.length === 0 && <li className="py-2 text-muted">None</li>}
        </ul>
      </Card>
      <Card className="p-5">
        <SectionTitle>Attendance (last 6 months)</SectionTitle>
        <Table minWidth={460}>
          <THead>
            <Th>Month</Th>
            <Th className="text-right">Working days</Th>
            <Th className="text-right">Present</Th>
            <Th className="text-right">Absent</Th>
            <Th className="text-right">Late</Th>
            <Th className="text-right">Rate</Th>
          </THead>
          <TBody>
            {[...months].reverse().map((m) => (
              <tr key={m.month}>
                <Td>{periodLabel(m.month)}</Td>
                <Td className="text-right">{m.summary.workingDays}</Td>
                <Td className="text-right">{m.summary.presentDays}</Td>
                <Td className="text-right">{m.summary.absentDays}</Td>
                <Td className="text-right">{m.summary.lateEntries}</Td>
                <Td className="text-right font-semibold">{formatRate(m.summary.attendanceRate)}</Td>
              </tr>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}

async function PayTab({ employeeId, basic, canEdit }: { employeeId: number; basic: string; canEdit: boolean }) {
  const [items, slips] = await Promise.all([getEmployeePayItems(employeeId), employeePayslips(employeeId)]);
  const active = items.filter((i) => i.amount !== null);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card className="p-5">
        <SectionTitle
          action={
            canEdit && (
              <Link href={`/payroll/salaries/${employeeId}`} className={buttonClass("secondary", "sm")}>
                <Pencil className="size-4" aria-hidden /> Edit salary
              </Link>
            )
          }
        >
          Salary structure
        </SectionTitle>
        <dl className="divide-y divide-slate-100 text-[15px]">
          <div className="flex justify-between py-2">
            <dt>Basic salary</dt>
            <dd className="font-semibold">{money(basic)}</dd>
          </div>
          {active.map((i) => (
            <div key={i.component_id} className="flex justify-between py-2">
              <dt>
                {i.name} <span className="text-xs text-muted">({i.kind})</span>
              </dt>
              <dd className={i.kind === "deduction" ? "text-red-600" : ""}>
                {i.kind === "deduction" ? "−" : ""}
                {money(i.amount)}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="p-5">
        <SectionTitle>Released payslips</SectionTitle>
        {slips.length === 0 ? (
          <EmptyState icon={FileText} title="No payslips yet" />
        ) : (
          <Table minWidth={520}>
            <THead>
              <Th>Month</Th>
              <Th className="text-right">Gross</Th>
              <Th className="text-right">PAYE</Th>
              <Th className="text-right">Net</Th>
              <Th className="text-right">Payslip</Th>
            </THead>
            <TBody>
              {slips.map((p) => (
                <tr key={p.id}>
                  <Td>{periodLabel(p.period)}</Td>
                  <Td className="text-right">{money(p.gross_pay)}</Td>
                  <Td className="text-right">{money(p.paye)}</Td>
                  <Td className="text-right font-semibold">{money(p.net_pay)}</Td>
                  <Td className="text-right">
                    <Link href={`/print/payslip/${p.id}`} className="font-semibold text-brand hover:underline">
                      View
                    </Link>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
