import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { requirePermission } from "@/lib/auth/current";
import { getEmployee } from "@/lib/employees/repository";
import { getEmployeePayItems } from "@/lib/payroll/repository";
import { saveSalaryAction } from "../actions";

export const metadata = { title: "Edit Salary" };

export default async function EditSalaryPage({ params }: PageProps<"/payroll/salaries/[id]">) {
  await requirePermission("salaries.manage");
  const id = Number((await params).id);
  const e = Number.isInteger(id) ? await getEmployee(id) : null;
  if (!e) notFound();
  const items = await getEmployeePayItems(id);
  const name = `${e.first_name} ${e.last_name}`;
  const group = (kind: string) => items.filter((i) => i.kind === kind);

  return (
    <Page
      title={`Salary · ${name}`}
      description={`${e.employee_no} · ${e.position ?? "—"} · ${e.department ?? "—"}`}
      breadcrumb={[{ label: "Salary Structures", href: "/payroll/salaries" }, { label: name }]}
    >
      <ActionForm action={saveSalaryAction} className="space-y-4">
        <input type="hidden" name="employee_id" value={id} />
        <Card className="p-5">
          <SectionTitle>Basic salary</SectionTitle>
          <Field label="Monthly basic salary (KSh)" htmlFor="basic_salary" className="max-w-sm">
            <Input id="basic_salary" name="basic_salary" type="number" min="0" step="0.01" required defaultValue={e.basic_salary} />
          </Field>
        </Card>
        <div className="grid gap-4 xl:grid-cols-2">
          {(["earning", "deduction"] as const).map((kind) => (
            <Card key={kind} className="p-5">
              <SectionTitle>{kind === "earning" ? "Recurring allowances" : "Recurring deductions"}</SectionTitle>
              <div className="grid gap-3 sm:grid-cols-2">
                {group(kind).map((c) => (
                  <Field
                    key={c.component_id}
                    label={c.name}
                    htmlFor={`c_${c.component_id}`}
                    hint={kind === "earning" ? (c.taxable ? "Taxable" : "Non-taxable") : undefined}
                  >
                    <Input id={`c_${c.component_id}`} name={`c_${c.component_id}`} type="number" min="0" step="0.01" defaultValue={c.amount ?? ""} placeholder="0.00" />
                  </Field>
                ))}
              </div>
            </Card>
          ))}
        </div>
        <p className="text-sm text-muted">
          Leave a field blank to remove that item. Allowances are prorated for partial months; statutory deductions (PAYE, NSSF, SHIF, Housing Levy) are calculated
          automatically.
        </p>
        <SubmitButton>Save salary structure</SubmitButton>
      </ActionForm>
    </Page>
  );
}
