import { CheckCircle2, ClipboardList, Clock, Send, XCircle } from "lucide-react";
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
import { formatDate, money } from "@/lib/format";
import { CATEGORY_LABELS, listRequests, REQUEST_CATEGORIES, requestCounts } from "@/lib/requests/repository";
import { submitRequest, withdrawRequest } from "./actions";

export const metadata = { title: "My Requests" };

const HINTS: Record<string, string> = {
  payroll: "e.g. salary advance, allowance query, deduction change",
  profile: "e.g. contact details, bank account, next of kin",
  document: "e.g. employment letter, certificate of service",
  other: "e.g. work tools, access, facilities",
};

export default async function MyRequestsPage({ searchParams }: PageProps<"/my-requests">) {
  const user = await requireEmployee();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const preset = typeof sp.category === "string" && (REQUEST_CATEGORIES as readonly string[]).includes(sp.category) ? sp.category : "";
  const [counts, all] = await Promise.all([requestCounts({ employeeId: user.employeeId }), listRequests({ employeeId: user.employeeId })]);
  const rows = status ? all.filter((r) => (status === "approved" ? r.status === "approved" || r.status === "completed" : r.status === status)) : all;

  return (
    <Page title="My Requests" description="Raise and track your HR, payroll and administrative requests.">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={ClipboardList} label="Total requests" value={counts.total} />
        <StatCard icon={CheckCircle2} tone="green" label="Approved" value={counts.approved} />
        <StatCard icon={Clock} tone="amber" label="Pending" value={counts.pending} />
        <StatCard icon={XCircle} tone="red" label="Rejected" value={counts.rejected} />
      </div>

      <Card className="p-4 sm:p-5" id="new">
        <SectionTitle>Create new request</SectionTitle>
        <ActionForm action={submitRequest} resetOnSuccess className="grid gap-3 md:grid-cols-2">
          <Field label="Request type" htmlFor="category">
            <Select id="category" name="category" required defaultValue={preset}>
              <option value="" disabled>
                Select a request type
              </option>
              {REQUEST_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]} ({HINTS[c]})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject" htmlFor="subject">
            <Input id="subject" name="subject" required maxLength={150} placeholder="Short summary" />
          </Field>
          <Field label="Details" htmlFor="details" className="md:col-span-2">
            <Textarea id="details" name="details" maxLength={2000} placeholder="Describe what you need" />
          </Field>
          <Field label="Amount in KSh (payroll requests only)" htmlFor="amount">
            <Input id="amount" name="amount" type="number" min="1" step="0.01" inputMode="decimal" />
          </Field>
          <div className="flex items-end">
            <SubmitButton>
              <Send className="size-4" aria-hidden /> Submit request
            </SubmitButton>
          </div>
        </ActionForm>
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle>My requests history</SectionTitle>
        <div className="mb-3">
          <TabLinks
            label="Filter requests"
            tabs={[
              { href: "/my-requests", label: "All requests", active: !status, count: counts.total },
              { href: "/my-requests?status=pending", label: "Pending", active: status === "pending", count: counts.pending },
              { href: "/my-requests?status=approved", label: "Approved", active: status === "approved", count: counts.approved },
              { href: "/my-requests?status=rejected", label: "Rejected", active: status === "rejected", count: counts.rejected },
            ]}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No requests to show" />
        ) : (
          <Table minWidth={860}>
            <THead>
              <Th>Request no.</Th>
              <Th>Type</Th>
              <Th>Details</Th>
              <Th>Date submitted</Th>
              <Th>Status</Th>
              <Th>Response</Th>
              <Th className="text-right">Action</Th>
            </THead>
            <TBody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="font-medium">{r.reference}</Td>
                  <Td className="whitespace-nowrap">{CATEGORY_LABELS[r.category]}</Td>
                  <Td className="max-w-72">
                    <p className="font-medium text-ink">{r.subject}</p>
                    {r.amount && <p className="text-xs text-muted">{money(r.amount)}</p>}
                  </Td>
                  <Td className="whitespace-nowrap">{formatDate(r.created_at)}</Td>
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td className="max-w-64 text-slate-600">{r.response ?? "—"}</Td>
                  <Td className="text-right">
                    {r.status === "pending" && (
                      <ActionForm action={withdrawRequest} quiet>
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton size="sm" confirmLabel="Withdraw">
                          Withdraw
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
