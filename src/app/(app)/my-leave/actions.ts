"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requireEmployee } from "@/lib/auth/current";
import {
  cancelLeave,
  createLeaveRequest,
  hasOverlappingLeave,
  leaveBalances,
  listLeaveTypes,
  workingDaysBetween,
} from "@/lib/leave/repository";
import { date, int, optStr, ValidationError } from "@/lib/validation";

export const applyForLeave = formAction(async (fd) => {
  const user = await requireEmployee();
  const typeId = int(fd, "leave_type_id", "Leave type");
  const start = date(fd, "start_date", "Start date");
  const end = date(fd, "end_date", "End date");
  const reason = optStr(fd, "reason", 1000);
  if (end < start) throw new ValidationError("End date must be on or after the start date.");

  const type = (await listLeaveTypes(true)).find((t) => t.id === typeId);
  if (!type) throw new ValidationError("Choose a valid leave type.");
  const days = await workingDaysBetween(start, end);
  if (days === 0) throw new ValidationError("The selected dates contain no working days.");
  if (await hasOverlappingLeave(user.employeeId, start, end))
    throw new ValidationError("You already have leave requested or approved for some of these dates.");
  const balance = (await leaveBalances(user.employeeId, Number(start.slice(0, 4)))).find((b) => b.id === typeId);
  if (balance && days > balance.available - balance.pending)
    throw new ValidationError(
      `This request is for ${days} working days but only ${Math.max(0, balance.available - balance.pending)} days of ${type.name} remain (including pending requests).`,
    );

  const id = await createLeaveRequest(user.employeeId, typeId, start, end, days, reason);
  await audit(user.id, "leave.request", "leave_request", id, { type: type.name, start, end, days });
  revalidatePath("/my-leave");
  return `Leave request submitted for ${days} working day${days === 1 ? "" : "s"}. You will be notified once it is reviewed.`;
});

export const cancelLeaveRequest = formAction(async (fd) => {
  const user = await requireEmployee();
  const id = int(fd, "id");
  if (!(await cancelLeave(id, user.employeeId))) throw new ValidationError("Only pending requests can be cancelled.");
  await audit(user.id, "leave.cancel", "leave_request", id);
  revalidatePath("/my-leave");
  return "Leave request cancelled.";
});
