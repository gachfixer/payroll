"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { deleteAttendance, upsertAttendance } from "@/lib/attendance/repository";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { todayIso } from "@/lib/dates";
import { date, int, optStr, str, ValidationError } from "@/lib/validation";

const time = (v: string | null, label: string) => {
  if (v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new ValidationError(`${label} must be a time like 08:00.`);
  return v;
};

export const saveAttendance = formAction(async (fd) => {
  const user = await requirePermission("attendance.manage");
  const employeeId = int(fd, "employee_id", "Employee");
  const day = date(fd, "date", "Date");
  if (day > todayIso()) throw new ValidationError("Attendance cannot be recorded for a future date.");
  const checkIn = time(str(fd, "check_in", "Check-in time"), "Check-in")!;
  const checkOut = time(optStr(fd, "check_out"), "Check-out");
  if (checkOut && checkOut <= checkIn) throw new ValidationError("Check-out must be after check-in.");
  await upsertAttendance(employeeId, day, checkIn, checkOut, user.id, optStr(fd, "notes", 300) ?? "Manual correction");
  await audit(user.id, "attendance.save", "attendance", `${employeeId}:${day}`, { checkIn, checkOut });
  revalidatePath("/attendance");
  return "Attendance saved.";
});

export const clearAttendance = formAction(async (fd) => {
  const user = await requirePermission("attendance.manage");
  const employeeId = int(fd, "employee_id");
  const day = date(fd, "date", "Date");
  await deleteAttendance(employeeId, day);
  await audit(user.id, "attendance.delete", "attendance", `${employeeId}:${day}`);
  revalidatePath("/attendance");
  return "Attendance record removed.";
});
