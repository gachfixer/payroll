"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { getRequest, respondToRequest } from "@/lib/requests/repository";
import { int, oneOf, optStr, ValidationError } from "@/lib/validation";

export const respondAction = formAction(async (fd) => {
  const user = await requirePermission("requests.manage");
  const id = int(fd, "id");
  const status = oneOf(fd, "status", ["approved", "rejected", "completed"] as const, "Outcome");
  const response = optStr(fd, "response", 1000);
  const req = await getRequest(id);
  if (!req) throw new ValidationError("Request not found.");
  if (user.role === "payroll" && req.category !== "payroll") throw new ValidationError("Payroll officers handle payroll requests only.");
  if (req.employee_id === user.employeeId) throw new ValidationError("You cannot respond to your own request.");
  if (status === "rejected" && !response) throw new ValidationError("Give a reason when rejecting a request.");
  if (!(await respondToRequest(id, status, user.id, response))) throw new ValidationError("This request is already closed.");
  await audit(user.id, `request.${status}`, "employee_request", req.reference, { response });
  revalidatePath("/requests");
  return `${req.reference} marked ${status}.`;
});
