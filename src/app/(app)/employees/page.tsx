import Link from "next/link";
import { CalendarClock, FileSignature, Search, UserMinus, UserPlus, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass, Input, Select } from "@/components/ui/form";
import { Page } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { requirePermission } from "@/lib/auth/current";
import { can } from "@/lib/auth/roles";
import { departmentScope } from "@/lib/auth/scope";
import { employeeStats, listEmployees } from "@/lib/employees/repository";
import { formatDate } from "@/lib/format";
import { orgLookups } from "@/lib/org/repository";

export const metadata = { title: "Employees" };

const s = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function EmployeesPage({ searchParams }: PageProps<"/employees">) {
  const user = await requirePermission("employees.view");
  const sp = await searchParams;
  const scope = departmentScope(user);
  const filters = {
    search: s(sp.q) || undefined,
    departmentId: Number(s(sp.department)) || undefined,
    branchId: Number(s(sp.branch)) || undefined,
    status: s(sp.status) || undefined,
    type: s(sp.type) || undefined,
    departmentIds: scope,
  };
  const [rows, stats, lookups] = await Promise.all([listEmployees(filters), employeeStats(scope), orgLookups()]);
  const canManage = can(user.role, "employees.manage");

  return (
    <Page
      title={scope ? "My Team" : "Employee Management"}
      description={scope ? "People in the departments you head." : "Manage employee records, employment details and staff information."}
      breadcrumb={[{ label: "Employees" }]}
      actions={
        canManage && (
          <Link href="/employees/new" className={buttonClass("primary")}>
            <UserPlus className="size-4" aria-hidden /> Add Employee
          </Link>
        )
      }
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={Users} label="Active employees" value={stats.active} sub={`${stats.total} on record`} href="/employees?status=active" />
        <StatCard icon={CalendarClock} tone="teal" label="Currently on leave" value={stats.on_leave} href="/employees?status=on_leave" />
        <StatCard icon={FileSignature} tone="purple" label="Contract employees" value={stats.contract} sub={`${stats.contracts_expiring} ending within 90 days`} href="/employees?type=contract" />
        <StatCard icon={UserMinus} tone="red" label="Suspended / terminated" value={stats.inactive} href="/employees?status=terminated" />
      </div>

      <Card className="p-4 sm:p-5">
        <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]" role="search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input name="q" defaultValue={filters.search} placeholder="Search name, employee no. or job title…" aria-label="Search employees" className="pl-10" />
          </div>
          <Select name="department" defaultValue={s(sp.department)} aria-label="Department">
            <option value="">All departments</option>
            {lookups.departments
              .filter((d) => !scope || scope.includes(d.id))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </Select>
          <Select name="branch" defaultValue={s(sp.branch)} aria-label="Branch">
            <option value="">All branches</option>
            {lookups.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select name="status" defaultValue={s(sp.status)} aria-label="Status">
            <option value="">Current staff</option>
            <option value="active">Active</option>
            <option value="on_leave">On leave</option>
            <option value="suspended">Suspended</option>
            <option value="terminated">Terminated</option>
          </Select>
          <Select name="type" defaultValue={s(sp.type)} aria-label="Employment type">
            <option value="">All types</option>
            <option value="permanent">Permanent</option>
            <option value="contract">Contract</option>
            <option value="casual">Casual</option>
            <option value="intern">Intern</option>
          </Select>
          <div className="flex gap-2">
            <button type="submit" className={buttonClass("primary")}>
              Filter
            </button>
            <Link href="/employees" className={buttonClass("secondary")}>
              Reset
            </Link>
          </div>
        </form>
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-bold text-ink">
          Employee directory <span className="text-base font-normal text-muted">({rows.length})</span>
        </h2>
        {rows.length === 0 ? (
          <EmptyState title="No employees match these filters" />
        ) : (
          <Table minWidth={900}>
            <THead>
              <Th>Employee</Th>
              <Th>Position</Th>
              <Th>Department</Th>
              <Th>Branch</Th>
              <Th>Type</Th>
              <Th>Joined</Th>
              <Th>Status</Th>
            </THead>
            <TBody>
              {rows.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <Td>
                    <Link href={`/employees/${e.id}`} className="font-semibold text-brand hover:underline">
                      {e.name}
                    </Link>
                    <p className="text-xs text-muted">{e.employee_no}</p>
                  </Td>
                  <Td>{e.position ?? "—"}</Td>
                  <Td>{e.department ?? "—"}</Td>
                  <Td>{e.branch ?? "—"}</Td>
                  <Td className="capitalize">{e.employment_type}</Td>
                  <Td className="whitespace-nowrap">{formatDate(e.date_joined)}</Td>
                  <Td>
                    <StatusBadge status={e.status} />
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
