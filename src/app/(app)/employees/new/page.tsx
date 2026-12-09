import { UserPlus } from "lucide-react";
import { EmployeeFormFields } from "@/components/employees/EmployeeForm";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Page } from "@/components/ui/Page";
import { requirePermission } from "@/lib/auth/current";
import { orgLookups } from "@/lib/org/repository";
import { createEmployeeAction } from "../actions";

export const metadata = { title: "Add Employee" };

export default async function NewEmployeePage() {
  await requirePermission("employees.manage");
  const lookups = await orgLookups();
  return (
    <Page
      title="Add Employee"
      description="Create a new employee record. An employee number is assigned automatically."
      breadcrumb={[{ label: "Employees", href: "/employees" }, { label: "Add Employee" }]}
    >
      <ActionForm action={createEmployeeAction}>
        <EmployeeFormFields lookups={lookups} includeSalary />
        <div className="mt-4 flex justify-end">
          <SubmitButton>
            <UserPlus className="size-4" aria-hidden /> Save employee
          </SubmitButton>
        </div>
      </ActionForm>
    </Page>
  );
}
