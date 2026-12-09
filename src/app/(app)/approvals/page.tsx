import Link from "next/link";
import { forbidden } from "next/navigation";
import { CalendarCheck, Wallet } from "lucide-react";
import { LeaveDecisionTable } from "@/components/leave/LeaveDecisionTable";
import { approveRunAction, rejectRunAction } from "@/components/payroll/run-actions";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass, Input } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { canApproveLeaveFor, departmentScope } from "@/lib/auth/scope";
import { formatDateTime, money, periodLabel } from "@/lib/format";
import { listLeaveRequests } from "@/lib/leave/repository";
import { listRuns } from "@/lib/payroll/repository";

export const metadata = { title: "Approvals" };

export default async function ApprovalsPage() {
  const user = await getCurrentUser();
  const canLeave = can(user.role, "leave.approve");
  const canPayroll = can(user.role, "payroll.approve");
  if (!canLeave && !canPayroll) forbidden();
  const scope = departmentScope(user);

  const [leave, runs] = await Promise.all([
    canLeave && (scope === undefined || scope.length) ? listLeaveRequests({ status: "pending", departmentIds: scope }) : Promise.resolve([]),
    canPayroll ? listRuns() : Promise.resolve([]),
  ]);
  const pendingRuns = runs.filter((r) => r.status === "processed");
  const leaveRows = leave.filter((r) => r.employee_id !== user.employeeId);

  return (
    <Page title="Approvals" description="Items waiting for your decision.">
      {canPayroll && (
        <Card className="p-4 sm:p-5">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Wallet className="size-5 text-brand" aria-hidden /> Payroll awaiting approval
            </span>
          </SectionTitle>
          {pendingRuns.length === 0 ? (
            <EmptyState title="No payroll runs are waiting for approval" />
          ) : (
            <ul className="space-y-3">
              {pendingRuns.map((r) => {
                const own = r.processed_by === user.id;
                return (
                  <li key={r.id} className="grid gap-3 rounded-xl border border-slate-200 p-4 lg:grid-cols-[1fr_auto]">
                    <div>
                      <p className="text-lg font-bold text-ink">{periodLabel(r.period)} payroll</p>
                      <p className="text-sm text-slate-600">
                        {r.employees} employees · Gross {money(r.gross, { whole: true })} · Net {money(r.net, { whole: true })} · PAYE {money(r.paye, { whole: true })}
                      </p>
                      <p className="text-xs text-muted">
                        Processed by {r.processed_by_name ?? "—"} · {formatDateTime(r.processed_at)}
                      </p>
                      <Link href={`/payroll/${r.id}`} className="mt-1 inline-block text-sm font-semibold text-brand hover:underline">
                        Review payroll register →
                      </Link>
                    </div>
                    {own ? (
                      <p className="self-center text-sm text-amber-700">You processed this payroll, so another approver must sign it off.</p>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                        <ActionForm action={approveRunAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <SubmitButton variant="success">Approve payroll</SubmitButton>
                        </ActionForm>
                        <ActionForm action={rejectRunAction} className="flex gap-2">
                          <input type="hidden" name="id" value={r.id} />
                          <Input name="reason" required placeholder="Reason to return" aria-label="Reason for returning the payroll" className="py-2 text-sm" />
                          <SubmitButton variant="secondary">Return</SubmitButton>
                        </ActionForm>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}
      {canLeave && (
        <Card className="p-4 sm:p-5">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <CalendarCheck className="size-5 text-brand" aria-hidden /> Leave requests {scope ? "from your team" : ""}
            </span>
          </SectionTitle>
          {scope && scope.length === 0 ? (
            <EmptyState title="You are not head of any department">Leave approvals appear here once HR assigns you as a department head.</EmptyState>
          ) : (
            <LeaveDecisionTable rows={leaveRows} canDecide={(r) => canApproveLeaveFor(user, r.department_id, r.employee_id)} />
          )}
          {can(user.role, "leave.configure") && (
            <Link href="/leave" className={`${buttonClass("secondary", "sm")} mt-3`}>
              Open Leave Management
            </Link>
          )}
        </Card>
      )}
    </Page>
  );
}
