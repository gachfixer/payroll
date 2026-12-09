import Link from "next/link";
import { Briefcase, Building, Building2, GitBranch, Network, Users } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field, Input, Select } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { listEmployees } from "@/lib/employees/repository";
import { getOrganisation, listBranches, listDepartments, listPositions } from "@/lib/org/repository";
import {
  deleteOrgUnitAction,
  saveBranchAction,
  saveDepartmentAction,
  saveOrganisationAction,
  savePositionAction,
} from "./actions";

export const metadata = { title: "Organisation" };

function DeleteButton({ kind, id }: { kind: string; id: number }) {
  return (
    <ActionForm action={deleteOrgUnitAction} quiet>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <ConfirmButton size="sm" confirmLabel="Delete">
        Delete
      </ConfirmButton>
    </ActionForm>
  );
}

const editLink = (tab: string, id: number) => (
  <Link href={`/organisation?tab=${tab}&edit=${id}#form`} scroll={false} className="text-sm font-semibold text-brand hover:underline">
    Edit
  </Link>
);

export default async function OrganisationPage({ searchParams }: PageProps<"/organisation">) {
  await requirePermission("org.manage");
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "overview";
  const editId = Number(sp.edit) || null;
  const [org, branches, departments, positions] = await Promise.all([getOrganisation(), listBranches(), listDepartments(), listPositions()]);
  const assigned = departments.reduce((n, d) => n + d.employees, 0);
  const tabs = [
    ["overview", "Overview", Building],
    ["branches", "Branches", GitBranch],
    ["departments", "Departments", Network],
    ["positions", "Positions", Briefcase],
  ] as const;

  return (
    <Page title="Organisation Structure" description="Manage entities, branches, departments and positions.">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={GitBranch} label="Branches / units" value={branches.length} href="/organisation?tab=branches" />
        <StatCard icon={Network} tone="teal" label="Departments" value={departments.length} href="/organisation?tab=departments" />
        <StatCard icon={Briefcase} tone="purple" label="Position types" value={positions.length} href="/organisation?tab=positions" />
        <StatCard icon={Users} tone="green" label="Employee assignments" value={assigned} href="/employees" />
      </div>
      <TabLinks label="Organisation sections" tabs={tabs.map(([id, label, icon]) => ({ href: `/organisation?tab=${id}`, label, icon, active: tab === id }))} />

      {tab === "overview" && (
        <Card className="p-5">
          <SectionTitle>Organisation details</SectionTitle>
          <ActionForm action={saveOrganisationAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Organisation name" htmlFor="name">
              <Input id="name" name="name" required defaultValue={org.name} />
            </Field>
            <Field label="Employer KRA PIN" htmlFor="kra_pin">
              <Input id="kra_pin" name="kra_pin" defaultValue={org.kra_pin ?? ""} />
            </Field>
            <Field label="NSSF employer number" htmlFor="nssf_employer_no">
              <Input id="nssf_employer_no" name="nssf_employer_no" defaultValue={org.nssf_employer_no ?? ""} />
            </Field>
            <Field label="Address" htmlFor="address">
              <Input id="address" name="address" defaultValue={org.address ?? ""} />
            </Field>
            <Field label="Phone" htmlFor="phone">
              <Input id="phone" name="phone" defaultValue={org.phone ?? ""} />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" name="email" type="email" defaultValue={org.email ?? ""} />
            </Field>
            <div>
              <SubmitButton>
                <Building2 className="size-4" aria-hidden /> Save details
              </SubmitButton>
            </div>
          </ActionForm>
        </Card>
      )}

      {tab === "branches" && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="p-5">
            <SectionTitle>Branches</SectionTitle>
            <Table minWidth={480}>
              <THead>
                <Th>Name</Th>
                <Th>Location</Th>
                <Th className="text-right">Employees</Th>
                <Th className="text-right">Actions</Th>
              </THead>
              <TBody>
                {branches.map((b) => (
                  <tr key={b.id}>
                    <Td className="font-medium">{b.name}</Td>
                    <Td>{b.location ?? "—"}</Td>
                    <Td className="text-right">{b.employees}</Td>
                    <Td>
                      <span className="flex items-center justify-end gap-3">
                        {editLink("branches", b.id)}
                        <DeleteButton kind="branch" id={b.id} />
                      </span>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </Card>
          <BranchForm branch={branches.find((b) => b.id === editId)} />
        </div>
      )}

      {tab === "departments" && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="p-5">
            <SectionTitle>Departments</SectionTitle>
            <Table minWidth={520}>
              <THead>
                <Th>Department</Th>
                <Th>Head</Th>
                <Th className="text-right">Employees</Th>
                <Th className="text-right">Actions</Th>
              </THead>
              <TBody>
                {departments.map((d) => (
                  <tr key={d.id}>
                    <Td className="font-medium">{d.name}</Td>
                    <Td>{d.head_name ?? <span className="text-muted">Not set</span>}</Td>
                    <Td className="text-right">{d.employees}</Td>
                    <Td>
                      <span className="flex items-center justify-end gap-3">
                        {editLink("departments", d.id)}
                        <DeleteButton kind="department" id={d.id} />
                      </span>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </Card>
          <DepartmentForm department={departments.find((d) => d.id === editId)} />
        </div>
      )}

      {tab === "positions" && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="p-5">
            <SectionTitle>Position establishment</SectionTitle>
            <Table minWidth={620}>
              <THead>
                <Th>Position</Th>
                <Th>Department</Th>
                <Th>Grade</Th>
                <Th className="text-right">Approved</Th>
                <Th className="text-right">Filled</Th>
                <Th className="text-right">Actions</Th>
              </THead>
              <TBody>
                {positions.map((p) => (
                  <tr key={p.id}>
                    <Td className="font-medium">{p.title}</Td>
                    <Td>{p.department}</Td>
                    <Td>{p.grade ?? "—"}</Td>
                    <Td className="text-right">{p.approved_count}</Td>
                    <Td className="text-right">
                      {p.filled > p.approved_count ? <Badge tone="red">{p.filled}</Badge> : p.filled < p.approved_count ? <Badge tone="amber">{p.filled}</Badge> : <Badge tone="green">{p.filled}</Badge>}
                    </Td>
                    <Td>
                      <span className="flex items-center justify-end gap-3">
                        {editLink("positions", p.id)}
                        <DeleteButton kind="position" id={p.id} />
                      </span>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </Card>
          <PositionForm position={positions.find((p) => p.id === editId)} departments={departments} />
        </div>
      )}
    </Page>
  );
}

function FormCard({ title, editing, tab, children }: { title: string; editing: boolean; tab: string; children: React.ReactNode }) {
  return (
    <Card className="h-fit p-5" id="form">
      <SectionTitle action={editing && <Link href={`/organisation?tab=${tab}`} className="text-sm font-semibold text-brand">Add new instead</Link>}>
        {title}
      </SectionTitle>
      {children}
    </Card>
  );
}

function BranchForm({ branch }: { branch?: { id: number; name: string; location: string | null } }) {
  return (
    <FormCard title={branch ? `Edit ${branch.name}` : "Add branch"} editing={!!branch} tab="branches">
      <ActionForm key={branch?.id ?? "new"} action={saveBranchAction} resetOnSuccess={!branch} className="space-y-3">
        {branch && <input type="hidden" name="id" value={branch.id} />}
        <Field label="Branch name" htmlFor="b-name">
          <Input id="b-name" name="name" required defaultValue={branch?.name} />
        </Field>
        <Field label="Location" htmlFor="b-loc">
          <Input id="b-loc" name="location" defaultValue={branch?.location ?? ""} />
        </Field>
        <SubmitButton>{branch ? "Save branch" : "Add branch"}</SubmitButton>
      </ActionForm>
    </FormCard>
  );
}

async function DepartmentForm({ department }: { department?: { id: number; name: string; head_employee_id: number | null } }) {
  const people = await listEmployees();
  return (
    <FormCard title={department ? `Edit ${department.name}` : "Add department"} editing={!!department} tab="departments">
      <ActionForm key={department?.id ?? "new"} action={saveDepartmentAction} resetOnSuccess={!department} className="space-y-3">
        {department && <input type="hidden" name="id" value={department.id} />}
        <Field label="Department name" htmlFor="d-name">
          <Input id="d-name" name="name" required defaultValue={department?.name} />
        </Field>
        <Field label="Head of department" htmlFor="d-head" hint="The head approves leave for this department.">
          <Select id="d-head" name="head_employee_id" defaultValue={department?.head_employee_id ?? ""}>
            <option value="">No head assigned</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.position ?? "—"}
              </option>
            ))}
          </Select>
        </Field>
        <SubmitButton>{department ? "Save department" : "Add department"}</SubmitButton>
      </ActionForm>
    </FormCard>
  );
}

function PositionForm({
  position,
  departments,
}: {
  position?: { id: number; title: string; department_id: number; grade: string | null; approved_count: number };
  departments: { id: number; name: string }[];
}) {
  return (
    <FormCard title={position ? `Edit ${position.title}` : "Add position"} editing={!!position} tab="positions">
      <ActionForm key={position?.id ?? "new"} action={savePositionAction} resetOnSuccess={!position} className="space-y-3">
        {position && <input type="hidden" name="id" value={position.id} />}
        <Field label="Position title" htmlFor="p-title">
          <Input id="p-title" name="title" required defaultValue={position?.title} />
        </Field>
        <Field label="Department" htmlFor="p-dept">
          <Select id="p-dept" name="department_id" required defaultValue={position?.department_id ?? ""}>
            <option value="" disabled>
              Select department
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Grade" htmlFor="p-grade">
            <Input id="p-grade" name="grade" defaultValue={position?.grade ?? ""} />
          </Field>
          <Field label="Approved positions" htmlFor="p-count">
            <Input id="p-count" name="approved_count" type="number" min="0" required defaultValue={position?.approved_count ?? 1} />
          </Field>
        </div>
        <SubmitButton>{position ? "Save position" : "Add position"}</SubmitButton>
      </ActionForm>
    </FormCard>
  );
}
