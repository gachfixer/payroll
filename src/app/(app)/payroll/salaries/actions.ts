"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { getEmployee } from "@/lib/employees/repository";
import { getEmployeePayItems, setEmployeePay } from "@/lib/payroll/repository";
import { int, num, optNum, ValidationError } from "@/lib/validation";

export const saveSalaryAction = formAction(async (fd) => {
  const user = await requirePermission("salaries.manage");
  const id = int(fd, "employee_id");
  const employee = await getEmployee(id);
  if (!employee) throw new ValidationError("Employee not found.");
  const basic = num(fd, "basic_salary", "Basic salary", { min: 0, max: 10_000_000 });
  const components = await getEmployeePayItems(id);
  const items = components.map((c) => {
    const amount = optNum(fd, `c_${c.component_id}`, c.name) ?? 0;
    if (amount < 0) throw new ValidationError(`${c.name} cannot be negative.`);
    return { componentId: c.component_id, amount };
  });
  await setEmployeePay(id, basic, items);
  await audit(user.id, "salary.update", "employee", id, {
    basic_from: Number(employee.basic_salary),
    basic_to: basic,
    items: items.filter((i) => i.amount > 0).length,
  });
  revalidatePath("/payroll/salaries");
  revalidatePath(`/payroll/salaries/${id}`);
  return "Salary structure saved. It applies to the next payroll calculation.";
});
