"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { hashPassword } from "@/lib/auth/password";
import {
  createEmployee,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  getEmployee,
  nextEmployeeNo,
  updateEmployee,
  type EmployeeInput,
} from "@/lib/employees/repository";
import { createUser } from "@/lib/users/repository";
import { bool, date, num, oneOf, optDate, optInt, optStr, str, ValidationError } from "@/lib/validation";

function parseEmployee(fd: FormData, employeeNo: string): EmployeeInput {
  const email = optStr(fd, "email", 200)?.toLowerCase() ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError("Email is not a valid email address.");
  const kra = optStr(fd, "kra_pin", 20)?.toUpperCase() ?? null;
  if (kra && !/^[AP]\d{9}[A-Z]$/.test(kra)) throw new ValidationError("KRA PIN must look like A012345678B.");
  const status = oneOf(fd, "status", EMPLOYEE_STATUSES, "Status");
  const termination = optDate(fd, "termination_date", "Termination date");
  if (status === "terminated" && !termination) throw new ValidationError("Enter the termination date for a terminated employee.");
  const joined = date(fd, "date_joined", "Date joined");
  if (termination && termination < joined) throw new ValidationError("Termination date cannot be before the date joined.");
  const payment = oneOf(fd, "payment_method", ["bank", "mpesa", "cash"] as const, "Payment method");
  const input: EmployeeInput = {
    employee_no: employeeNo,
    first_name: str(fd, "first_name", "First name", 80),
    last_name: str(fd, "last_name", "Last name", 80),
    gender: optStr(fd, "gender"),
    date_of_birth: optDate(fd, "date_of_birth", "Date of birth"),
    national_id: optStr(fd, "national_id", 20),
    kra_pin: kra,
    nssf_no: optStr(fd, "nssf_no", 30),
    shif_no: optStr(fd, "shif_no", 30),
    email,
    phone: optStr(fd, "phone", 30),
    address: optStr(fd, "address", 300),
    next_of_kin_name: optStr(fd, "next_of_kin_name", 120),
    next_of_kin_phone: optStr(fd, "next_of_kin_phone", 30),
    branch_id: optInt(fd, "branch_id"),
    department_id: optInt(fd, "department_id"),
    position_id: optInt(fd, "position_id"),
    employment_type: oneOf(fd, "employment_type", EMPLOYMENT_TYPES, "Employment type"),
    status,
    date_joined: joined,
    contract_end_date: optDate(fd, "contract_end_date", "Contract end date"),
    termination_date: termination,
    payment_method: payment,
    bank_name: optStr(fd, "bank_name", 80),
    bank_branch: optStr(fd, "bank_branch", 80),
    bank_account: optStr(fd, "bank_account", 40),
    mpesa_phone: optStr(fd, "mpesa_phone", 30),
  };
  if (payment === "bank" && !(input.bank_name && input.bank_account)) throw new ValidationError("Enter the bank name and account number.");
  if (payment === "mpesa" && !input.mpesa_phone) throw new ValidationError("Enter the M-Pesa phone number.");
  return input;
}

export const createEmployeeAction = formAction(async (fd) => {
  const user = await requirePermission("employees.manage");
  const input = parseEmployee(fd, (await nextEmployeeNo()));
  const basic = num(fd, "basic_salary", "Basic salary", { min: 0, max: 10_000_000 });
  const withLogin = bool(fd, "create_login");
  if (withLogin && !input.email) throw new ValidationError("A self-service login needs an email address.");
  const id = await createEmployee(input, basic);
  await audit(user.id, "employee.create", "employee", id, { employee_no: input.employee_no });

  if (withLogin && input.email) {
    const temp = randomBytes(9).toString("base64url");
    await createUser({ email: input.email, passwordHash: await hashPassword(temp), role: "employee", employeeId: id, displayName: `${input.first_name} ${input.last_name}` });
    await audit(user.id, "user.create", "user", input.email, { role: "employee" });
    revalidatePath("/employees");
    return {
      message: `Employee ${input.employee_no} created with a self-service login. Temporary password: ${temp} — share it securely and ask them to change it after signing in.`,
      link: { href: `/employees/${id}`, label: "Open employee record" },
    };
  }
  revalidatePath("/employees");
  redirect(`/employees/${id}`);
});

export const updateEmployeeAction = formAction(async (fd) => {
  const user = await requirePermission("employees.manage");
  const id = Number(fd.get("id"));
  const existing = await getEmployee(id);
  if (!existing) throw new ValidationError("Employee not found.");
  const input = parseEmployee(fd, existing.employee_no);
  await updateEmployee(id, input);
  await audit(user.id, "employee.update", "employee", id);
  revalidatePath(`/employees/${id}`);
  revalidatePath("/employees");
  return "Employee details saved.";
});
