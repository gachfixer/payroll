"use server";
import { revalidatePath } from "next/cache";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/current";
import type { PayeBand } from "@/lib/payroll/calc";
import { saveComponent, saveStatutorySettings } from "@/lib/payroll/repository";
import { bool, date, num, oneOf, optInt, optStr, str, ValidationError } from "@/lib/validation";

export const saveComponentAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.configure");
  const id = optInt(fd, "id");
  const code = str(fd, "code", "Code", 20).toUpperCase();
  if (!/^[A-Z0-9_]+$/.test(code)) throw new ValidationError("Code may contain only letters, numbers and underscores.");
  const kind = oneOf(fd, "kind", ["earning", "deduction"] as const, "Type");
  await saveComponent({
    id,
    code,
    name: str(fd, "name", "Name", 80),
    kind,
    taxable: kind === "earning" && bool(fd, "taxable"),
    is_active: id ? bool(fd, "is_active") : true,
  });
  await audit(user.id, id ? "component.update" : "component.create", "pay_component", id ?? code);
  revalidatePath("/payroll/settings");
  return id ? "Pay component updated." : "Pay component added.";
});

/** Bands are entered as lines "upTo rate%", with a final "rest rate%". */
function parseBands(text: string): PayeBand[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new ValidationError("Enter at least one PAYE band.");
  const bands = lines.map((line, i) => {
    const m = line.match(/^([\d,]+(?:\.\d+)?|rest)\s+@?\s*([\d.]+)\s*%?$/i);
    if (!m) throw new ValidationError(`PAYE band line ${i + 1} should look like "24000 10%" or "rest 35%".`);
    const upTo = m[1].toLowerCase() === "rest" ? null : Number(m[1].replace(/,/g, ""));
    const rate = Number(m[2]) / 100;
    if (rate < 0 || rate > 1) throw new ValidationError(`PAYE band line ${i + 1} has an invalid rate.`);
    return { upTo, rate };
  });
  bands.forEach((b, i) => {
    if (b.upTo === null && i !== bands.length - 1) throw new ValidationError("Only the last PAYE band can be 'rest'.");
    if (i > 0 && b.upTo !== null && b.upTo <= (bands[i - 1].upTo ?? Infinity)) throw new ValidationError("PAYE band limits must increase.");
  });
  if (bands[bands.length - 1].upTo !== null) throw new ValidationError("The last PAYE band must be 'rest'.");
  return bands;
}

export const saveStatutoryAction = formAction(async (fd) => {
  const user = await requirePermission("payroll.configure");
  const effectiveFrom = date(fd, "effective_from", "Effective from");
  if (!effectiveFrom.endsWith("-01")) throw new ValidationError("Statutory settings take effect from the 1st of a month.");
  const pct = (name: string, label: string) => num(fd, name, label, { min: 0, max: 100 }) / 100;
  const s = {
    effectiveFrom,
    payeBands: parseBands(String(fd.get("paye_bands") ?? "")),
    personalRelief: num(fd, "personal_relief", "Personal relief", { min: 0 }),
    nssfRate: pct("nssf_rate", "NSSF rate"),
    nssfLowerLimit: num(fd, "nssf_lower_limit", "NSSF lower limit", { min: 0 }),
    nssfUpperLimit: num(fd, "nssf_upper_limit", "NSSF upper limit", { min: 0 }),
    shifRate: pct("shif_rate", "SHIF rate"),
    shifMinimum: num(fd, "shif_minimum", "SHIF minimum", { min: 0 }),
    housingLevyRate: pct("housing_levy_rate", "Housing levy rate"),
    deductShifAhlBeforePaye: bool(fd, "deduct_before_paye"),
    notes: optStr(fd, "notes", 500),
  };
  if (s.nssfUpperLimit < s.nssfLowerLimit) throw new ValidationError("NSSF upper limit must be at least the lower limit.");
  await saveStatutorySettings(s);
  await audit(user.id, "statutory.save", "statutory_settings", effectiveFrom, s);
  revalidatePath("/payroll/settings");
  return `Statutory rates effective ${effectiveFrom} saved. Recalculate any draft payroll for that period.`;
});
