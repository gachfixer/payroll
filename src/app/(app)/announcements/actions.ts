"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { ANNOUNCEMENT_CATEGORIES, createAnnouncement, deleteAnnouncement } from "@/lib/announcements/repository";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { int, oneOf, optInt, optStr, str, ValidationError } from "@/lib/validation";

export const publishAnnouncement = formAction(async (fd) => {
  const user = await requirePermission("announcements.manage");
  const category = oneOf(fd, "category", ANNOUNCEMENT_CATEGORIES, "Category");
  const eventAt = optStr(fd, "event_at");
  if (category === "event" && !eventAt) throw new ValidationError("Events need a date and time.");
  if (eventAt && Number.isNaN(Date.parse(eventAt))) throw new ValidationError("Enter a valid event date and time.");
  const title = str(fd, "title", "Title", 150);
  const id = await createAnnouncement({
    title,
    body: str(fd, "body", "Message", 4000),
    category,
    departmentId: optInt(fd, "department_id"),
    // datetime-local has no zone; the organisation runs on East Africa Time.
    eventAt: eventAt ? `${eventAt}:00+03:00` : null,
    location: optStr(fd, "location", 150),
    userId: user.id,
  });
  await audit(user.id, "announcement.publish", "announcement", id ?? null, { title });
  revalidatePath("/announcements");
  revalidatePath("/communication");
  revalidatePath("/dashboard");
  return "Published.";
});

export const removeAnnouncement = formAction(async (fd) => {
  const user = await requirePermission("announcements.manage");
  const id = int(fd, "id");
  await deleteAnnouncement(id);
  await audit(user.id, "announcement.delete", "announcement", id);
  revalidatePath("/announcements");
  revalidatePath("/communication");
  return "Deleted.";
});
