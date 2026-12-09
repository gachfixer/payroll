"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { periodLabel } from "@/lib/format";
import {
  addAdjustment,
  createRun,
  deleteAdjustment,
  deleteDraftRun,
  getRun,
  processRun,
  transitionRun,
} from "@/lib/payroll/repository";
import { bool, int, num, oneOf, optDate, str, ValidationError } from "@/lib/validation";

const refresh = (id?: number) => {
  revalidatePath("/payroll");
  if (id) revalidatePath(`/payroll/${id}`);
  revalidatePath("/approvals");
  revalidatePath("/dashboard");
};

export const createRunAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const period = str(fd, "period", "Month");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new ValidationError("Choose a valid month.");
  const id = await createRun(period, user.id, optDate(fd, "payment_date", "Payment date"));
  await audit(user.id, "payroll.create", "payroll_run", id, { period });
  refresh();
  redirect(`/payroll/${id}`);
});

export const processRunAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const id = int(fd, "id");
  try {
    const { count, warnings } = await processRun(id, user.id);
    await audit(user.id, "payroll.process", "payroll_run", id, { count, warnings: warnings.length });
    refresh(id);
    return `Calculated ${count} payslips.${warnings.length ? ` Check: ${warnings.slice(0, 5).join(" · ")}${warnings.length > 5 ? ` (+${warnings.length - 5} more)` : ""}` : ""}`;
  } catch (e) {
    if (e instanceof Error && !("code" in e)) throw new ValidationError(e.message);
    throw e;
  }
});

export const approveRunAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.approve");
  const id = int(fd, "id");
  const run = await getRun(id);
  if (!run) throw new ValidationError("Payroll run not found.");
  if (run.processed_by === user.id) throw new ValidationError("The person who processed a payroll cannot also approve it.");
  if (!(await transitionRun(id, ["processed"], "approved", user.id))) throw new ValidationError("Only processed payrolls can be approved.");
  await audit(user.id, "payroll.approve", "payroll_run", id, { period: run.period });
  refresh(id);
  return `${periodLabel(run.period)} payroll approved. Payslips are now visible to employees.`;
});

export const rejectRunAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.approve");
  const id = int(fd, "id");
  const reason = str(fd, "reason", "Reason", 500);
  if (!(await transitionRun(id, ["processed"], "draft", user.id))) throw new ValidationError("Only processed payrolls can be returned.");
  await audit(user.id, "payroll.return", "payroll_run", id, { reason });
  refresh(id);
  return "Payroll returned to draft for correction.";
});

export const reopenRunAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const id = int(fd, "id");
  if (!(await transitionRun(id, ["approved"], "draft", user.id))) throw new ValidationError("Only approved (unpaid) payrolls can be reopened.");
  await audit(user.id, "payroll.reopen", "payroll_run", id);
  refresh(id);
  return "Payroll reopened as draft.";
});

export const markPaidAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const id = int(fd, "id");
  const paymentDate = optDate(fd, "payment_date", "Payment date");
  if (!(await transitionRun(id, ["approved"], "paid", user.id, paymentDate))) throw new ValidationError("Only approved payrolls can be marked as paid.");
  await audit(user.id, "payroll.paid", "payroll_run", id, { paymentDate });
  refresh(id);
  return "Payroll marked as paid.";
});

export const deleteRunAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const id = int(fd, "id");
  if (!(await deleteDraftRun(id))) throw new ValidationError("Only draft or processed payrolls can be deleted.");
  await audit(user.id, "payroll.delete", "payroll_run", id);
  refresh();
  redirect("/payroll");
});

export const addAdjustmentAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const runId = int(fd, "run_id");
  const run = await getRun(runId);
  if (!run || !["draft", "processed"].includes(run.status)) throw new ValidationError("Adjustments can only be added to draft or processed payrolls.");
  const kind = oneOf(fd, "kind", ["earning", "deduction"] as const, "Type");
  const amount = num(fd, "amount", "Amount", { min: 0.01, max: 10_000_000 });
  const name = str(fd, "name", "Description", 100);
  await addAdjustment(runId, int(fd, "employee_id", "Employee"), kind, name, amount, kind === "earning" && bool(fd, "taxable"), user.id);
  await audit(user.id, "payroll.adjustment_add", "payroll_run", runId, { kind, name, amount });
  refresh(runId);
  return "Adjustment added. Recalculate the payroll to apply it.";
});

export const deleteAdjustmentAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.process");
  const runId = int(fd, "run_id");
  const run = await getRun(runId);
  if (!run || !["draft", "processed"].includes(run.status)) throw new ValidationError("This payroll is locked.");
  await deleteAdjustment(runId, int(fd, "id"));
  await audit(user.id, "payroll.adjustment_delete", "payroll_run", runId);
  refresh(runId);
  return "Adjustment removed.";
});
