import { CalendarDays, CalendarPlus, Clock, Plane } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requireEmployee } from "@/lib/auth/current";
import { todayIso } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { leaveBalances, listLeaveRequests, listLeaveTypes } from "@/lib/leave/repository";
import { applyForLeave, cancelLeaveRequest } from "./actions";

export const metadata = { title: "My Leave" };

export default async function MyLeavePage({ searchParams }: PageProps<"/my-leave">) {
  const user = await requireEmployee();
  const { year: yearParam } = await searchParams;
  const today = todayIso();
  const thisYear = Number(today.slice(0, 4));
  const year = Number(yearParam) || thisYear;
  const [balances, requests, types] = await Promise.all([
    leaveBalances(user.employeeId, year),
    listLeaveRequests({ employeeId: user.employeeId }),
    listLeaveTypes(true),
  ]);
  const annual = balances.find((b) => b.name === "Annual Leave");
  const sick = balances.find((b) => b.name === "Sick Leave");
  const taken = balances.reduce((n, b) => n + b.taken, 0);
  const pending = requests.filter((r) => r.status === "pending");
  const upcoming = requests.filter((r) => r.status !== "rejected" && r.status !== "cancelled" && r.end_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date));

  return (
    <Page title="My Leave" description="Manage your leave applications and balances.">
      <TabLinks
        label="Reporting year"
        tabs={[thisYear - 1, thisYear, thisYear + 1].map((y) => ({ href: `/my-leave?year=${y}`, label: String(y), active: y === year }))}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={CalendarDays} label="Annual leave balance" value={`${annual?.available ?? 0} days`} sub={`of ${annual?.days_per_year ?? 0} days`} />
        <StatCard icon={CalendarPlus} tone="teal" label="Sick leave balance" value={`${sick?.available ?? 0} days`} sub={`of ${sick?.days_per_year ?? 0} days`} />
        <StatCard icon={Plane} tone="purple" label="Leave taken" value={`${taken} days`} sub={`in ${year}`} />
        <StatCard icon={Clock} tone="amber" label="Pending requests" value={pending.length} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="p-4 sm:p-5">
          <SectionTitle>My leave balance · {year}</SectionTitle>
          <ul className="space-y-4">
            {balances.map((b) => {
              const pct = b.days_per_year ? Math.min(100, (b.taken / b.days_per_year) * 100) : 0;
              return (
                <li key={b.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold text-ink">
                      {b.name}
                      {!b.is_paid && <span className="ml-1 font-normal text-muted">(unpaid)</span>}
                    </span>
                    <span className="text-slate-600">
                      {b.taken} taken · <span className="font-semibold text-green-700">{b.available} available</span>
                      {b.pending > 0 && <span className="text-amber-700"> · {b.pending} pending</span>}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${b.taken} of ${b.days_per_year} days taken`}>
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="p-4 sm:p-5" id="apply">
          <SectionTitle>Apply for leave</SectionTitle>
          <ActionForm action={applyForLeave} resetOnSuccess className="space-y-3">
            <Field label="Leave type" htmlFor="leave_type_id">
              <Select id="leave_type_id" name="leave_type_id" required defaultValue="">
                <option value="" disabled>
                  Select leave type
                </option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date" htmlFor="start_date">
                <Input id="start_date" name="start_date" type="date" required min={today} />
              </Field>
              <Field label="End date" htmlFor="end_date">
                <Input id="end_date" name="end_date" type="date" required min={today} />
              </Field>
            </div>
            <Field label="Reason (optional)" htmlFor="reason" hint="Weekends and public holidays are not counted.">
              <Textarea id="reason" name="reason" maxLength={1000} />
            </Field>
            <SubmitButton>
              <CalendarPlus className="size-4" aria-hidden /> Submit request
            </SubmitButton>
          </ActionForm>
          {upcoming.length > 0 && (
            <div className="mt-5 rounded-xl bg-blue-50 p-3 text-sm">
              <p className="font-semibold text-ink">Upcoming leave</p>
              {upcoming.slice(0, 2).map((r) => (
                <p key={r.id} className="mt-1 text-slate-700">
                  {formatDate(r.start_date)} – {formatDate(r.end_date)} · {r.leave_type} · {Number(r.days)} days · <StatusBadge status={r.status} />
                </p>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <SectionTitle>My leave requests</SectionTitle>
        {requests.length === 0 ? (
          <EmptyState title="No leave requests yet" />
        ) : (
          <Table minWidth={760}>
            <THead>
              <Th>Leave type</Th>
              <Th>Period</Th>
              <Th className="text-right">Days</Th>
              <Th>Status</Th>
              <Th>Reviewer note</Th>
              <Th className="text-right">Action</Th>
            </THead>
            <TBody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <Td className="font-medium">{r.leave_type}</Td>
                  <Td className="whitespace-nowrap">
                    {formatDate(r.start_date)} – {formatDate(r.end_date)}
                  </Td>
                  <Td className="text-right">{Number(r.days)}</Td>
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td className="max-w-64 text-slate-600">{r.review_note ?? (r.reviewer ? `Reviewed by ${r.reviewer}` : "—")}</Td>
                  <Td className="text-right">
                    {r.status === "pending" && (
                      <ActionForm action={cancelLeaveRequest} quiet>
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton size="sm" confirmLabel="Cancel request">
                          Cancel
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
    </Page>
  );
}
