import { CheckCircle2, ClipboardList, Clock, XCircle } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/form";
import { Page } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { formatDate, money } from "@/lib/format";
import { CATEGORY_LABELS, listRequests, requestCounts, type RequestCategory } from "@/lib/requests/repository";
import { respondAction } from "./actions";

export const metadata = { title: "Employee Requests" };

export default async function RequestsPage({ searchParams }: PageProps<"/requests">) {
  const user = await requirePermission("requests.manage");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const categories: RequestCategory[] | undefined = user.role === "payroll" ? ["payroll"] : undefined;
  const [counts, rows] = await Promise.all([requestCounts({ categories }), listRequests({ status: status || undefined, categories })]);

  return (
    <Page
      title="Employee Requests"
      description={categories ? "Payroll requests raised by employees." : "HR, payroll and administrative requests raised by employees."}
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={ClipboardList} label="Total requests" value={counts.total} href="/requests" />
        <StatCard icon={Clock} tone="amber" label="Pending" value={counts.pending} href="/requests?status=pending" />
        <StatCard icon={CheckCircle2} tone="green" label="Approved / completed" value={counts.approved} href="/requests?status=approved" />
        <StatCard icon={XCircle} tone="red" label="Rejected" value={counts.rejected} href="/requests?status=rejected" />
      </div>
      <Card className="p-4 sm:p-5">
        <div className="mb-3">
          <TabLinks
            label="Filter by status"
            tabs={[
              { href: "/requests", label: "All", active: !status },
              { href: "/requests?status=pending", label: "Pending", active: status === "pending", count: counts.pending },
              { href: "/requests?status=approved", label: "Approved", active: status === "approved" },
              { href: "/requests?status=completed", label: "Completed", active: status === "completed" },
              { href: "/requests?status=rejected", label: "Rejected", active: status === "rejected" },
            ]}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No requests to show" />
        ) : (
          <Table minWidth={1000}>
            <THead>
              <Th>Request</Th>
              <Th>Employee</Th>
              <Th>Details</Th>
              <Th>Submitted</Th>
              <Th>Status</Th>
              <Th>Response</Th>
            </THead>
            <TBody>
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <Td>
                    <p className="font-medium">{r.reference}</p>
                    <p className="text-xs text-muted">{CATEGORY_LABELS[r.category]}</p>
                  </Td>
                  <Td>
                    <p className="font-medium text-ink">{r.employee_name}</p>
                    <p className="text-xs text-muted">{r.department ?? "—"}</p>
                  </Td>
                  <Td className="max-w-72">
                    <p className="font-medium text-ink">{r.subject}</p>
                    {r.details && <p className="text-sm text-slate-600">{r.details}</p>}
                    {r.amount && <p className="text-sm font-semibold">{money(r.amount)}</p>}
                  </Td>
                  <Td className="whitespace-nowrap">{formatDate(r.created_at)}</Td>
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td className="min-w-72">
                    {(r.status === "pending" || r.status === "approved") && r.employee_id !== user.employeeId ? (
                      <ActionForm action={respondAction} quiet className="space-y-2">
                        <input type="hidden" name="id" value={r.id} />
                        <Input name="response" placeholder="Response to the employee" defaultValue={r.response ?? ""} aria-label={`Response to ${r.reference}`} className="py-1.5 text-sm" />
                        <span className="flex flex-wrap gap-2">
                          {r.status === "pending" && (
                            <SubmitButton size="sm" variant="success" name="status" value="approved">
                              Approve
                            </SubmitButton>
                          )}
                          <SubmitButton size="sm" variant="secondary" name="status" value="completed">
                            Complete
                          </SubmitButton>
                          {r.status === "pending" && (
                            <SubmitButton size="sm" variant="danger" name="status" value="rejected">
                              Reject
                            </SubmitButton>
                          )}
                        </span>
                      </ActionForm>
                    ) : (
                      <span className="text-sm text-slate-600">
                        {r.response ?? "—"}
                        {r.handler && <span className="block text-xs text-muted">{r.handler} · {formatDate(r.handled_at)}</span>}
                      </span>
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
