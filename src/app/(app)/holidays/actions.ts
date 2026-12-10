"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { periodLabel } from "@/lib/format";
import { kenyaHolidays } from "@/lib/holidays/kenya";
import { addHolidays, deleteHoliday, getHoliday, holidayImpact, saveHoliday } from "@/lib/holidays/repository";
import { date, int, optDate, str, ValidationError } from "@/lib/validation";

const done = () => {
  revalidatePath("/holidays");
  revalidatePath("/", "layout"); // attendance, leave and payroll all read holidays
};

/** Plain-language note on what a holiday change does to payroll and leave already recorded. */
async function impactNote(dates: string[]): Promise<string> {
  const { runs, leaveRequests } = await holidayImpact(dates);
  const notes: string[] = [];
  for (const r of runs) {
    const month = periodLabel(r.period);
    if (r.status === "approved" || r.status === "paid")
      notes.push(`${month} payroll is already ${r.status}, so its payslips are unchanged.`);
    else if (r.status === "processed") notes.push(`${month} payroll is processed: recalculate it to apply this change.`);
  }
  if (leaveRequests)
    notes.push(
      `${leaveRequests} leave request${leaveRequests === 1 ? "" : "s"} cover${leaveRequests === 1 ? "s" : ""} ${dates.length === 1 ? "this date" : "these dates"}; day counts already recorded are not changed.`,
    );
  return notes.length ? " " + notes.join(" ") : "";
}

function checkYear(d: string) {
  const y = Number(d.slice(0, 4));
  if (y < 2000 || y > 2100) throw new ValidationError("Choose a date between 2000 and 2100.");
}

export const saveHolidayAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const original = optDate(fd, "original_date", "Original date");
  const day = date(fd, "date", "Date");
  checkYear(day);
  const name = str(fd, "name", "Holiday name", 100);
  if (original && !(await getHoliday(original))) throw new ValidationError("That holiday no longer exists. Refresh the page.");
  if (!(await saveHoliday(original, day, name))) throw new ValidationError("There is already a holiday on that date.");
  await audit(user.id, original ? "holiday.update" : "holiday.create", "holiday", day, original && original !== day ? { from: original } : { name });
  const note = await impactNote(original && original !== day ? [original, day] : [day]);
  done();
  return (original ? "Holiday updated." : "Holiday added.") + note;
});

export const deleteHolidayAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const day = date(fd, "date", "Date");
  const existing = await getHoliday(day);
  if (!existing || !(await deleteHoliday(day))) throw new ValidationError("That holiday no longer exists.");
  await audit(user.id, "holiday.delete", "holiday", day, { name: existing.name });
  const note = await impactNote([day]);
  done();
  return `${existing.name} removed.` + note;
});

export const addKenyaHolidaysAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const year = int(fd, "year", "Year");
  if (year < 2000 || year > 2100) throw new ValidationError("Choose a year between 2000 and 2100.");
  const list = kenyaHolidays(year);
  const added = await addHolidays(list);
  await audit(user.id, "holiday.add_standard", "holiday", year, { added });
  done();
  if (!added.length) return `All of Kenya's standard holidays for ${year} are already listed.`;
  const n = added.length;
  return `Added ${n} holiday${n === 1 ? "" : "s"} for ${year}. Add Eid al-Fitr and any specially gazetted days by hand.` + (await impactNote(added));
});
