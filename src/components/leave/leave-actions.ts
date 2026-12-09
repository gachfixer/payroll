"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth/current";
import { canApproveLeaveFor } from "@/lib/auth/scope";
import { pool } from "@/lib/db";
import { decideLeave, getLeaveRequest } from "@/lib/leave/repository";
import { int, oneOf, optStr, ValidationError } from "@/lib/validation";

/** Approve or reject a leave request (HR for everyone; department heads for their departments). */
export const decideLeaveAction = formAction(async (fd) => {
  const user = await getCurrentUser();
  const id = int(fd, "id");
  const decision = oneOf(fd, "decision", ["approved", "rejected"] as const, "Decision");
  const note = optStr(fd, "note", 500);
  const request = await getLeaveRequest(id);
  if (!request) throw new ValidationError("Leave request not found.");
  if (!canApproveLeaveFor(user, request.department_id, request.employee_id))
    throw new ValidationError("You are not allowed to decide on this request.");
  if (decision === "rejected" && !note) throw new ValidationError("Give a reason when rejecting a request.");
  if (!(await decideLeave(id, decision, user.id, note))) throw new ValidationError("This request has already been decided.");
  // Keep the employee status in step with leave that has started.
  if (decision === "approved")
    await pool.query(
      "UPDATE employees SET status = 'on_leave' WHERE id = $1 AND status = 'active' AND current_date BETWEEN $2 AND $3",
      [request.employee_id, request.start_date, request.end_date],
    );
  await audit(user.id, `leave.${decision === "approved" ? "approve" : "reject"}`, "leave_request", id, { note });
  revalidatePath("/leave");
  revalidatePath("/approvals");
  return decision === "approved" ? "Leave approved." : "Leave rejected.";
});
