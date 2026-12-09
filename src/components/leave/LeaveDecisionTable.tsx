import { Check, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/form";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { formatDate } from "@/lib/format";
import type { LeaveRequestRow } from "@/lib/leave/repository";
import { decideLeaveAction } from "./leave-actions";

export function LeaveDecisionTable({ rows, canDecide }: { rows: LeaveRequestRow[]; canDecide: (r: LeaveRequestRow) => boolean }) {
  if (rows.length === 0) return <EmptyState title="No leave requests to show" />;
  return (
    <Table minWidth={980}>
      <THead>
        <Th>Employee</Th>
        <Th>Leave type</Th>
        <Th>Period</Th>
        <Th className="text-right">Days</Th>
        <Th>Reason</Th>
        <Th>Status</Th>
        <Th>Decision</Th>
      </THead>
      <TBody>
        {rows.map((r) => (
          <tr key={r.id} className="align-top">
            <Td>
              <p className="font-medium text-ink">{r.employee_name}</p>
              <p className="text-xs text-muted">{r.department ?? "—"}</p>
            </Td>
            <Td>{r.leave_type}</Td>
            <Td className="whitespace-nowrap">
              {formatDate(r.start_date)} – {formatDate(r.end_date)}
            </Td>
            <Td className="text-right">{Number(r.days)}</Td>
            <Td className="max-w-56 text-slate-600">{r.reason ?? "—"}</Td>
            <Td>
              <StatusBadge status={r.status} />
            </Td>
            <Td className="min-w-72">
              {r.status === "pending" && canDecide(r) ? (
                <ActionForm action={decideLeaveAction} quiet className="space-y-2">
                  <input type="hidden" name="id" value={r.id} />
                  <Input name="note" placeholder="Note (required to reject)" aria-label={`Note for ${r.employee_name}`} className="py-1.5 text-sm" />
                  <span className="flex gap-2">
                    <SubmitButton size="sm" variant="success" name="decision" value="approved">
                      <Check className="size-4" aria-hidden /> Approve
                    </SubmitButton>
                    <SubmitButton size="sm" variant="danger" name="decision" value="rejected">
                      <X className="size-4" aria-hidden /> Reject
                    </SubmitButton>
                  </span>
                </ActionForm>
              ) : (
                <span className="text-sm text-slate-600">
                  {r.reviewer ? `${r.reviewer}${r.review_note ? ` — ${r.review_note}` : ""}` : r.status === "pending" ? "Awaiting department head / HR" : "—"}
                </span>
              )}
            </Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}
