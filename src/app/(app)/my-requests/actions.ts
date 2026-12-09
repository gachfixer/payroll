"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requireEmployee } from "@/lib/auth/current";
import { cancelRequest, createRequest, REQUEST_CATEGORIES } from "@/lib/requests/repository";
import { int, oneOf, optNum, optStr, str, ValidationError } from "@/lib/validation";

export const submitRequest = formAction(async (fd) => {
  const user = await requireEmployee();
  const category = oneOf(fd, "category", REQUEST_CATEGORIES, "Request type");
  const subject = str(fd, "subject", "Subject", 150);
  const details = optStr(fd, "details", 2000);
  const amount = optNum(fd, "amount", "Amount");
  if (amount !== null && (amount <= 0 || amount > 10_000_000)) throw new ValidationError("Enter a valid amount.");
  const ref = await createRequest(user.employeeId, category, subject, details, amount);
  await audit(user.id, "request.create", "employee_request", ref, { category, subject });
  revalidatePath("/my-requests");
  return `Request ${ref} submitted.`;
});

export const withdrawRequest = formAction(async (fd) => {
  const user = await requireEmployee();
  const id = int(fd, "id");
  if (!(await cancelRequest(id, user.employeeId))) throw new ValidationError("Only pending requests can be withdrawn.");
  await audit(user.id, "request.cancel", "employee_request", id);
  revalidatePath("/my-requests");
  return "Request withdrawn.";
});
