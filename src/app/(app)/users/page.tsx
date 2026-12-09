import { KeyRound, Search, ShieldCheck, UserPlus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { requirePermission } from "@/lib/auth/current";
import { ROLE_LABELS, ROLE_SHORT, ROLES } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/format";
import { employeesWithoutAccount, listUsers, userCountsByRole } from "@/lib/users/repository";
import { createUserAction, resetPasswordAction, updateUserAction } from "./actions";

export const metadata = { title: "Users & Roles" };

const ROLE_SUMMARY: Record<string, string> = {
  admin: "Full oversight: organisation, users, audit log, approvals and all reports.",
  hr: "Employees, organisation, attendance, leave, requests and announcements.",
  payroll: "Salary structures, payroll processing, statutory settings and payroll reports.",
  manager: "Approves team leave and payroll runs; views team records and reports.",
  employee: "Self-service: profile, attendance, leave, payslips, P9 and requests.",
};

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  const me = await requirePermission("users.manage");
  const sp = await searchParams;
  const role = typeof sp.role === "string" && (ROLES as readonly string[]).includes(sp.role) ? sp.role : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const [users, counts, unlinked] = await Promise.all([listUsers({ role: role || undefined, search: q || undefined }), userCountsByRole(), employeesWithoutAccount()]);

  return (
    <Page title="Users & Roles" description="Who can sign in, and what each account can do.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {ROLES.map((r) => {
          const c = counts.find((x) => x.role === r);
          return <StatCard key={r} icon={ShieldCheck} tone={r === "admin" ? "red" : r === "employee" ? "teal" : "blue"} label={ROLE_SHORT[r]} value={c?.active ?? 0} sub={`${c?.total ?? 0} accounts`} href={`/users?role=${r}`} />;
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-5">
          <form role="search" className="mb-4 flex flex-wrap gap-2">
            <div className="relative min-w-60 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
              <Input name="q" defaultValue={q} placeholder="Search name or email…" aria-label="Search users" className="pl-10" />
            </div>
            <Select name="role" defaultValue={role} aria-label="Role" className="w-48">
              <option value="">All roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_SHORT[r]}
                </option>
              ))}
            </Select>
            <button type="submit" className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">
              Filter
            </button>
          </form>
          <Table minWidth={980}>
            <THead>
              <Th>User</Th>
              <Th>Employee</Th>
              <Th>Last sign-in</Th>
              <Th>Role & access</Th>
              <Th className="text-right">Password</Th>
            </THead>
            <TBody>
              {users.map((u) => (
                <tr key={u.id} className="align-top">
                  <Td>
                    <p className="font-medium text-ink">
                      {u.display_name} {u.id === me.id && <Badge tone="blue">You</Badge>}
                    </p>
                    <p className="text-xs text-muted">{u.email}</p>
                  </Td>
                  <Td className="text-sm">{u.employee_no ? `${u.employee_no} · ${u.department ?? "—"}` : <span className="text-muted">None</span>}</Td>
                  <Td className="whitespace-nowrap text-sm">{u.last_login_at ? formatDateTime(u.last_login_at) : <span className="text-muted">Never</span>}</Td>
                  <Td>
                    <ActionForm action={updateUserAction} quiet className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <Select name="role" defaultValue={u.role} aria-label={`Role for ${u.display_name}`} className="w-44 py-1.5 text-sm">
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_SHORT[r]}
                          </option>
                        ))}
                      </Select>
                      <Checkbox name="is_active" defaultChecked={u.is_active} label="Active" />
                      <SubmitButton size="sm" variant="secondary">
                        Save
                      </SubmitButton>
                    </ActionForm>
                  </Td>
                  <Td className="text-right">
                    <ActionForm action={resetPasswordAction}>
                      <input type="hidden" name="id" value={u.id} />
                      <ConfirmButton size="sm" confirmLabel="Reset now" variant="secondary">
                        <KeyRound className="size-4" aria-hidden /> Reset
                      </ConfirmButton>
                    </ActionForm>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        </Card>

        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <SectionTitle>Create account</SectionTitle>
            <ActionForm action={createUserAction} resetOnSuccess className="space-y-3">
              <Field label="Employee" htmlFor="employee_id" hint="Leave empty only for administrator accounts.">
                <Select id="employee_id" name="employee_id" defaultValue="">
                  <option value="">No employee record</option>
                  {unlinked.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Display name (admin accounts)" htmlFor="display_name">
                <Input id="display_name" name="display_name" />
              </Field>
              <Field label="Sign-in email" htmlFor="u-email">
                <Input id="u-email" name="email" type="email" required />
              </Field>
              <Field label="Role" htmlFor="u-role">
                <Select id="u-role" name="role" defaultValue="employee">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </Select>
              </Field>
              <SubmitButton>
                <UserPlus className="size-4" aria-hidden /> Create account
              </SubmitButton>
            </ActionForm>
          </Card>
          <Card className="p-4 sm:p-5">
            <SectionTitle>What each role can do</SectionTitle>
            <dl className="space-y-2 text-sm">
              {ROLES.map((r) => (
                <div key={r}>
                  <dt className="font-semibold text-ink">{ROLE_LABELS[r]}</dt>
                  <dd className="text-slate-600">{ROLE_SUMMARY[r]}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </Page>
  );
}
