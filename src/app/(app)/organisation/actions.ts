"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import { deleteOrgUnit, saveBranch, saveDepartment, saveOrganisation, savePosition } from "@/lib/org/repository";
import { int, oneOf, optInt, optStr, str, ValidationError } from "@/lib/validation";

const done = () => revalidatePath("/organisation");

export const saveOrganisationAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  await saveOrganisation({
    name: str(fd, "name", "Organisation name", 150),
    kra_pin: optStr(fd, "kra_pin", 20),
    nssf_employer_no: optStr(fd, "nssf_employer_no", 40),
    address: optStr(fd, "address", 300),
    phone: optStr(fd, "phone", 40),
    email: optStr(fd, "email", 150),
  });
  await audit(user.id, "org.update", "organisation", 1);
  revalidatePath("/", "layout");
  return "Organisation details saved.";
});

export const saveBranchAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const id = optInt(fd, "id");
  await saveBranch(id, str(fd, "name", "Branch name", 100), optStr(fd, "location", 200));
  await audit(user.id, id ? "branch.update" : "branch.create", "branch", id);
  done();
  return id ? "Branch updated." : "Branch added.";
});

export const saveDepartmentAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const id = optInt(fd, "id");
  await saveDepartment(id, str(fd, "name", "Department name", 100), optInt(fd, "head_employee_id"));
  await audit(user.id, id ? "department.update" : "department.create", "department", id);
  done();
  return id ? "Department updated." : "Department added.";
});

export const savePositionAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const id = optInt(fd, "id");
  const approved = int(fd, "approved_count", "Approved positions");
  if (approved < 0) throw new ValidationError("Approved positions cannot be negative.");
  await savePosition(id, str(fd, "title", "Position title", 100), int(fd, "department_id", "Department"), optStr(fd, "grade", 20), approved);
  await audit(user.id, id ? "position.update" : "position.create", "position", id);
  done();
  return id ? "Position updated." : "Position added.";
});

export const deleteOrgUnitAction = formAction(async (fd) => {
  const user = await requirePermission("org.manage");
  const kind = oneOf(fd, "kind", ["branch", "department", "position"] as const, "Type");
  const id = int(fd, "id");
  if (!(await deleteOrgUnit(kind, id))) throw new ValidationError(`This ${kind} still has employees assigned. Reassign them first.`);
  await audit(user.id, `${kind}.delete`, kind, id);
  done();
  return "Deleted.";
});
