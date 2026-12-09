import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import type { Option } from "@/lib/org/repository";
import type { EmployeeRecord } from "@/lib/employees/repository";

interface EmployeeFormFieldsProps {
  employee?: EmployeeRecord;
  lookups: { branches: Option[]; departments: Option[]; positions: Option[] };
  includeSalary?: boolean;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-4 text-lg font-bold text-ink">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </Card>
  );
}

/** Field groups shared by the Add and Edit employee forms. */
export function EmployeeFormFields({ employee: e, lookups, includeSalary }: EmployeeFormFieldsProps) {
  const opt = (list: Option[], value: number | null | undefined, placeholder: string, name: string) => (
    <Select id={name} name={name} defaultValue={value ?? ""}>
      <option value="">{placeholder}</option>
      {list.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </Select>
  );
  return (
    <div className="space-y-4">
      <Group title="Personal details">
        <Field label="First name" htmlFor="first_name">
          <Input id="first_name" name="first_name" required defaultValue={e?.first_name} />
        </Field>
        <Field label="Last name" htmlFor="last_name">
          <Input id="last_name" name="last_name" required defaultValue={e?.last_name} />
        </Field>
        <Field label="Gender" htmlFor="gender">
          <Select id="gender" name="gender" defaultValue={e?.gender ?? ""}>
            <option value="">Not specified</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Date of birth" htmlFor="date_of_birth">
          <Input id="date_of_birth" name="date_of_birth" type="date" defaultValue={e?.date_of_birth ?? ""} />
        </Field>
        <Field label="National ID" htmlFor="national_id">
          <Input id="national_id" name="national_id" defaultValue={e?.national_id ?? ""} />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" defaultValue={e?.email ?? ""} />
        </Field>
        <Field label="Phone" htmlFor="phone">
          <Input id="phone" name="phone" type="tel" defaultValue={e?.phone ?? ""} />
        </Field>
        <Field label="Next of kin" htmlFor="next_of_kin_name">
          <Input id="next_of_kin_name" name="next_of_kin_name" defaultValue={e?.next_of_kin_name ?? ""} />
        </Field>
        <Field label="Next of kin phone" htmlFor="next_of_kin_phone">
          <Input id="next_of_kin_phone" name="next_of_kin_phone" type="tel" defaultValue={e?.next_of_kin_phone ?? ""} />
        </Field>
        <Field label="Address" htmlFor="address" className="sm:col-span-2 xl:col-span-3">
          <Textarea id="address" name="address" rows={2} defaultValue={e?.address ?? ""} />
        </Field>
      </Group>

      <Group title="Employment">
        <Field label="Branch" htmlFor="branch_id">{opt(lookups.branches, e?.branch_id, "Select branch", "branch_id")}</Field>
        <Field label="Department" htmlFor="department_id">{opt(lookups.departments, e?.department_id, "Select department", "department_id")}</Field>
        <Field label="Position" htmlFor="position_id">{opt(lookups.positions, e?.position_id, "Select position", "position_id")}</Field>
        <Field label="Employment type" htmlFor="employment_type">
          <Select id="employment_type" name="employment_type" defaultValue={e?.employment_type ?? "permanent"}>
            <option value="permanent">Permanent</option>
            <option value="contract">Contract</option>
            <option value="casual">Casual</option>
            <option value="intern">Intern</option>
          </Select>
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={e?.status ?? "active"}>
            <option value="active">Active</option>
            <option value="on_leave">On leave</option>
            <option value="suspended">Suspended</option>
            <option value="terminated">Terminated</option>
          </Select>
        </Field>
        <Field label="Date joined" htmlFor="date_joined">
          <Input id="date_joined" name="date_joined" type="date" required defaultValue={e?.date_joined ?? ""} />
        </Field>
        <Field label="Contract end date" htmlFor="contract_end_date">
          <Input id="contract_end_date" name="contract_end_date" type="date" defaultValue={e?.contract_end_date ?? ""} />
        </Field>
        <Field label="Termination date" htmlFor="termination_date" hint="Last day of employment; pay is prorated.">
          <Input id="termination_date" name="termination_date" type="date" defaultValue={e?.termination_date ?? ""} />
        </Field>
        {includeSalary && (
          <Field label="Basic salary (KSh / month)" htmlFor="basic_salary" hint="Allowances and deductions are set in Salary Structures.">
            <Input id="basic_salary" name="basic_salary" type="number" min="0" step="0.01" required />
          </Field>
        )}
      </Group>

      <Group title="Statutory numbers">
        <Field label="KRA PIN" htmlFor="kra_pin">
          <Input id="kra_pin" name="kra_pin" placeholder="A012345678B" defaultValue={e?.kra_pin ?? ""} />
        </Field>
        <Field label="NSSF number" htmlFor="nssf_no">
          <Input id="nssf_no" name="nssf_no" defaultValue={e?.nssf_no ?? ""} />
        </Field>
        <Field label="SHIF number" htmlFor="shif_no">
          <Input id="shif_no" name="shif_no" defaultValue={e?.shif_no ?? ""} />
        </Field>
      </Group>

      <Group title="Payment details">
        <Field label="Payment method" htmlFor="payment_method">
          <Select id="payment_method" name="payment_method" defaultValue={e?.payment_method ?? "bank"}>
            <option value="bank">Bank transfer</option>
            <option value="mpesa">M-Pesa</option>
            <option value="cash">Cash</option>
          </Select>
        </Field>
        <Field label="Bank name" htmlFor="bank_name">
          <Input id="bank_name" name="bank_name" defaultValue={e?.bank_name ?? ""} />
        </Field>
        <Field label="Bank branch" htmlFor="bank_branch">
          <Input id="bank_branch" name="bank_branch" defaultValue={e?.bank_branch ?? ""} />
        </Field>
        <Field label="Account number" htmlFor="bank_account">
          <Input id="bank_account" name="bank_account" defaultValue={e?.bank_account ?? ""} />
        </Field>
        <Field label="M-Pesa phone" htmlFor="mpesa_phone">
          <Input id="mpesa_phone" name="mpesa_phone" type="tel" defaultValue={e?.mpesa_phone ?? ""} />
        </Field>
      </Group>
      {includeSalary && (
        <Card className="p-4 sm:p-5">
          <Checkbox name="create_login" defaultChecked label="Create a self-service login for this employee (uses the email above)" />
        </Card>
      )}
    </div>
  );
}
