"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { saveLeaveType } from "@/lib/leave/repository";
import { bool, int, optInt, str, ValidationError } from "@/lib/validation";

export const saveLeaveTypeAction = formAction(async (fd) => {
  const user = await requirePermission("leave.configure");
  const id = optInt(fd, "id");
  const days = int(fd, "days_per_year", "Days per year");
  if (days < 0 || days > 366) throw new ValidationError("Days per year must be between 0 and 366.");
  const name = str(fd, "name", "Name", 60);
  await saveLeaveType(id, name, days, bool(fd, "is_paid"), id ? bool(fd, "is_active") : true);
  await audit(user.id, id ? "leave_type.update" : "leave_type.create", "leave_type", id, { name, days });
  revalidatePath("/leave");
  return id ? "Leave type updated." : "Leave type added.";
});
