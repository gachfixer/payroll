// Kenyan payroll calculation engine. Pure functions only (no imports) so the app,
// tests and the seed script can all share the exact same rules.
//
// Statutory rates are NOT hard-coded here: they come from the effective-dated
// `statutory_settings` table so they can be updated when the law changes.

export interface PayeBand {
  /** Upper bound of the band in monthly taxable pay; null for the top band. */
  upTo: number | null;
  rate: number;
}

export interface StatutorySettings {
  payeBands: PayeBand[];
  personalRelief: number;
  nssfRate: number;
  nssfLowerLimit: number;
  nssfUpperLimit: number;
  shifRate: number;
  shifMinimum: number;
  housingLevyRate: number;
  /** Since Dec 2024, SHIF and Affordable Housing Levy are deductible before PAYE. */
  deductShifAhlBeforePaye: boolean;
}

export interface PayItem {
  name: string;
  amount: number;
  taxable?: boolean;
}

export interface PayInput {
  basicSalary: number;
  /** Calendar days the employee was employed in the period (for joiners / leavers). */
  daysPayable: number;
  daysInPeriod: number;
  /** Approved unpaid leave days and working days in the period (for the deduction). */
  unpaidLeaveDays?: number;
  workingDaysInPeriod?: number;
  /** Recurring earnings (prorated for partial months). */
  earnings: PayItem[];
  /** One-off earnings for this period only, e.g. overtime or bonus (never prorated). */
  oneOffEarnings?: PayItem[];
  deductions: PayItem[];
}

export type LineKind = "earning" | "deduction" | "statutory" | "employer";

export interface PayslipLine {
  kind: LineKind;
  name: string;
  amount: number;
}

export interface PayResult {
  basicPay: number;
  grossPay: number;
  taxablePay: number;
  nssfEmployee: number;
  nssfEmployer: number;
  shif: number;
  housingLevyEmployee: number;
  housingLevyEmployer: number;
  payeBeforeRelief: number;
  personalRelief: number;
  paye: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
  lines: PayslipLine[];
  warnings: string[];
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** NSSF (Act 2013): Tier I on pay up to the lower limit, Tier II up to the upper limit. */
export function nssfContribution(pensionablePay: number, s: StatutorySettings) {
  const tier1 = Math.min(pensionablePay, s.nssfLowerLimit) * s.nssfRate;
  const tier2 = Math.max(0, Math.min(pensionablePay, s.nssfUpperLimit) - s.nssfLowerLimit) * s.nssfRate;
  return { tier1: round2(tier1), tier2: round2(tier2), total: round2(tier1 + tier2) };
}

export function shifContribution(grossPay: number, s: StatutorySettings) {
  if (grossPay <= 0) return 0;
  return round2(Math.max(grossPay * s.shifRate, s.shifMinimum));
}

/** Graduated PAYE tax on monthly taxable pay, before personal relief. */
export function payeTax(taxablePay: number, bands: PayeBand[]) {
  let tax = 0;
  let lower = 0;
  for (const band of bands) {
    if (taxablePay <= lower) break;
    const upper = band.upTo ?? Infinity;
    tax += (Math.min(taxablePay, upper) - lower) * band.rate;
    lower = upper;
  }
  return round2(tax);
}

export function calculatePay(input: PayInput, s: StatutorySettings): PayResult {
  const lines: PayslipLine[] = [];
  const warnings: string[] = [];

  const prorate = input.daysInPeriod > 0 ? Math.min(1, input.daysPayable / input.daysInPeriod) : 0;
  let basicPay = round2(input.basicSalary * prorate);
  lines.push({
    kind: "earning",
    name: prorate < 1 ? `Basic salary (${input.daysPayable}/${input.daysInPeriod} days)` : "Basic salary",
    amount: basicPay,
  });

  if (input.unpaidLeaveDays && input.workingDaysInPeriod) {
    const cut = round2(Math.min(basicPay, (input.basicSalary / input.workingDaysInPeriod) * input.unpaidLeaveDays));
    if (cut > 0) {
      basicPay = round2(basicPay - cut);
      lines.push({ kind: "earning", name: `Unpaid leave (${input.unpaidLeaveDays} days)`, amount: -cut });
    }
  }

  let nonTaxable = 0;
  let earnings = 0;
  const allEarnings = [
    ...input.earnings.map((e) => ({ ...e, amount: e.amount * prorate })),
    ...(input.oneOffEarnings ?? []),
  ];
  for (const e of allEarnings) {
    const amount = round2(e.amount);
    if (amount <= 0) continue;
    earnings += amount;
    if (e.taxable === false) nonTaxable += amount;
    lines.push({ kind: "earning", name: e.taxable === false ? `${e.name} (non-taxable)` : e.name, amount });
  }

  const grossPay = round2(basicPay + earnings);
  const nssf = nssfContribution(grossPay, s);
  const shif = shifContribution(grossPay, s);
  const housingLevy = round2(grossPay * s.housingLevyRate);

  const allowable = nssf.total + (s.deductShifAhlBeforePaye ? shif + housingLevy : 0);
  const taxablePay = round2(Math.max(0, grossPay - nonTaxable - allowable));
  const payeBeforeRelief = payeTax(taxablePay, s.payeBands);
  const personalRelief = round2(Math.min(payeBeforeRelief, s.personalRelief));
  const paye = round2(payeBeforeRelief - personalRelief);

  lines.push(
    { kind: "statutory", name: "PAYE", amount: paye },
    { kind: "statutory", name: "NSSF (Tier I)", amount: nssf.tier1 },
    { kind: "statutory", name: "NSSF (Tier II)", amount: nssf.tier2 },
    { kind: "statutory", name: "SHIF", amount: shif },
    { kind: "statutory", name: "Affordable Housing Levy", amount: housingLevy },
  );

  let otherDeductions = 0;
  for (const d of input.deductions) {
    const amount = round2(d.amount);
    if (amount <= 0) continue;
    otherDeductions += amount;
    lines.push({ kind: "deduction", name: d.name, amount });
  }
  otherDeductions = round2(otherDeductions);

  const housingLevyEmployer = housingLevy;
  lines.push(
    { kind: "employer", name: "NSSF (employer)", amount: nssf.total },
    { kind: "employer", name: "Housing Levy (employer)", amount: housingLevyEmployer },
  );

  const totalDeductions = round2(paye + nssf.total + shif + housingLevy + otherDeductions);
  const netPay = round2(grossPay - totalDeductions);

  if (netPay < 0) warnings.push("Deductions exceed gross pay.");
  else if (grossPay > 0 && netPay < grossPay / 3)
    warnings.push("Net pay is below one-third of gross pay (Employment Act s.19(3)).");

  return {
    basicPay,
    grossPay,
    taxablePay,
    nssfEmployee: nssf.total,
    nssfEmployer: nssf.total,
    shif,
    housingLevyEmployee: housingLevy,
    housingLevyEmployer,
    payeBeforeRelief,
    personalRelief,
    paye,
    otherDeductions,
    totalDeductions,
    netPay,
    lines: lines.filter((l) => l.amount !== 0 || l.kind === "statutory"),
    warnings,
  };
}
