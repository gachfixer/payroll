import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/form";
import { Page } from "@/components/ui/Page";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { requirePermission } from "@/lib/auth/current";
import { ROLE_SHORT } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/format";
import { listAudit } from "@/lib/users/repository";

export const metadata = { title: "Audit Log" };

const PAGE = 50;

export default async function AuditLogPage({ searchParams }: PageProps<"/audit-log">) {
  await requirePermission("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const rows = await listAudit(PAGE + 1, (page - 1) * PAGE);
  const more = rows.length > PAGE;

  return (
    <Page title="Audit Log" description="Every sign-in and change made in the system, newest first.">
      <Card className="p-4 sm:p-5">
        <Table minWidth={860}>
          <THead>
            <Th>When</Th>
            <Th>User</Th>
            <Th>Action</Th>
            <Th>Record</Th>
            <Th>Details</Th>
          </THead>
          <TBody>
            {rows.slice(0, PAGE).map((r) => (
              <tr key={r.id} className="align-top">
                <Td className="whitespace-nowrap text-sm">{formatDateTime(r.created_at)}</Td>
                <Td>
                  <p className="text-sm font-medium text-ink">{r.user_name ?? "System"}</p>
                  {r.user_role && <p className="text-xs text-muted">{ROLE_SHORT[r.user_role]}</p>}
                </Td>
                <Td className="font-mono text-sm">{r.action}</Td>
                <Td className="text-sm">
                  {r.entity}
                  {r.entity_id ? ` #${r.entity_id}` : ""}
                </Td>
                <Td className="max-w-md break-words font-mono text-xs text-slate-600">{r.details ? JSON.stringify(r.details) : "—"}</Td>
              </tr>
            ))}
          </TBody>
        </Table>
        <div className="mt-4 flex justify-between">
          {page > 1 ? (
            <Link href={`/audit-log?page=${page - 1}`} className={buttonClass("secondary", "sm")}>
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          {more && (
            <Link href={`/audit-log?page=${page + 1}`} className={buttonClass("secondary", "sm")}>
              Older →
            </Link>
          )}
        </div>
      </Card>
    </Page>
  );
}
