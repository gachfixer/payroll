import Link from "next/link";
import { CalendarCheck, CalendarX, Clock, Settings2 } from "lucide-react";
import { LeaveDecisionTable } from "@/components/leave/LeaveDecisionTable";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { canApproveLeaveFor } from "@/lib/auth/scope";
import { todayIso } from "@/lib/dates";
import { leaveCounts, listLeaveRequests, listLeaveTypes } from "@/lib/leave/repository";
import { saveLeaveTypeAction } from "./actions";

export const metadata = { title: "Leave Management" };

export default async function LeaveManagementPage({ searchParams }: PageProps<"/leave">) {
  const user = await requirePermission("leave.configure");
  const sp = await searchParams;
  const tab = sp.tab === "types" ? "types" : "requests";
  const status = typeof sp.status === "string" ? sp.status : "";
  const year = Number(todayIso().slice(0, 4));
  const [counts, rows, types] = await Promise.all([
    leaveCounts(),
    listLeaveRequests({ status: status || undefined, year: status === "pending" ? undefined : year }),
    listLeaveTypes(),
  ]);
  const editId = Number(sp.edit) || null;
  const editing = types.find((t) => t.id === editId);

  return (
    <Page title="Leave Management" description="Review leave requests across the organisation and configure leave types.">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={Clock} tone="amber" label="Pending approval" value={counts.pending} href="/leave?status=pending" />
        <StatCard icon={CalendarCheck} tone="teal" label="On leave today" value={counts.on_leave_today} />
        <StatCard icon={CalendarCheck} tone="green" label={`Approved in ${year}`} value={counts.approved_this_year} href="/leave?status=approved" />
        <StatCard icon={CalendarX} tone="red" label={`Rejected in ${year}`} value={counts.rejected_this_year} href="/leave?status=rejected" />
      </div>
      <TabLinks
        label="Leave sections"
        tabs={[
          { href: "/leave", label: "Requests", icon: CalendarCheck, active: tab === "requests" },
          { href: "/leave?tab=types", label: "Leave types", icon: Settings2, active: tab === "types" },
        ]}
      />
      {tab === "requests" ? (
        <Card className="p-4 sm:p-5">
          <div className="mb-3">
            <TabLinks
              label="Filter by status"
              tabs={[
                { href: "/leave", label: `All (${year})`, active: !status },
                { href: "/leave?status=pending", label: "Pending", active: status === "pending", count: counts.pending },
                { href: "/leave?status=approved", label: "Approved", active: status === "approved" },
                { href: "/leave?status=rejected", label: "Rejected", active: status === "rejected" },
              ]}
            />
          </div>
          <LeaveDecisionTable rows={rows} canDecide={(r) => canApproveLeaveFor(user, r.department_id, r.employee_id)} />
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="p-5">
            <SectionTitle>Leave types</SectionTitle>
            <Table minWidth={480}>
              <THead>
                <Th>Name</Th>
                <Th className="text-right">Days / year</Th>
                <Th>Paid</Th>
                <Th>Status</Th>
                <Th className="text-right">Action</Th>
              </THead>
              <TBody>
                {types.map((t) => (
                  <tr key={t.id}>
                    <Td className="font-medium">{t.name}</Td>
                    <Td className="text-right">{t.days_per_year}</Td>
                    <Td>{t.is_paid ? <Badge tone="green">Paid</Badge> : <Badge tone="amber">Unpaid</Badge>}</Td>
                    <Td>{t.is_active ? <Badge tone="blue">Active</Badge> : <Badge>Inactive</Badge>}</Td>
                    <Td className="text-right">
                      <Link href={`/leave?tab=types&edit=${t.id}`} className="text-sm font-semibold text-brand hover:underline">
                        Edit
                      </Link>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <p className="mt-3 text-sm text-muted">Unpaid leave days are deducted from pay, prorated over the working days in the month.</p>
          </Card>
          <Card className="h-fit p-5">
            <SectionTitle action={editing && <Link href="/leave?tab=types" className="text-sm font-semibold text-brand">Add new instead</Link>}>
              {editing ? `Edit ${editing.name}` : "Add leave type"}
            </SectionTitle>
            <ActionForm key={editing?.id ?? "new"} action={saveLeaveTypeAction} resetOnSuccess={!editing} className="space-y-3">
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <Field label="Name" htmlFor="lt-name">
                <Input id="lt-name" name="name" required defaultValue={editing?.name} />
              </Field>
              <Field label="Days per year" htmlFor="lt-days">
                <Input id="lt-days" name="days_per_year" type="number" min="0" max="366" required defaultValue={editing?.days_per_year ?? 0} />
              </Field>
              <Checkbox name="is_paid" defaultChecked={editing?.is_paid ?? true} label="Paid leave" />
              {editing && <Checkbox name="is_active" defaultChecked={editing.is_active} label="Active (employees can apply)" />}
              <SubmitButton>{editing ? "Save leave type" : "Add leave type"}</SubmitButton>
            </ActionForm>
          </Card>
        </div>
      )}
    </Page>
  );
}
