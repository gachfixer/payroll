// Reference data shared by the demo seed (db-reset.ts) and the clean production setup (db-setup.ts):
// Kenyan public holidays, leave types, pay components and effective-dated statutory rates.
// Statutory values are a starting point only: verify them against current KRA / NSSF / SHA guidance,
// then keep them current under Payroll > Settings.
import type { StatutorySettings } from "../src/lib/payroll/calc.ts";

export const HOLIDAYS: [string, string][] = [
  ["2026-01-01", "New Year's Day"],
  ["2026-04-03", "Good Friday"],
  ["2026-04-06", "Easter Monday"],
  ["2026-05-01", "Labour Day"],
  ["2026-06-01", "Madaraka Day"],
  ["2026-10-10", "Mazingira Day"],
  ["2026-10-20", "Mashujaa Day"],
  ["2026-12-12", "Jamhuri Day"],
  ["2026-12-25", "Christmas Day"],
  ["2026-12-26", "Boxing Day"],
  // 2027: Sunday holidays are observed on the Monday. Verify against the Kenya Gazette and add
  // Eid al-Fitr and any newly gazetted days once announced.
  ["2027-01-01", "New Year's Day"],
  ["2027-03-26", "Good Friday"],
  ["2027-03-29", "Easter Monday"],
  ["2027-05-01", "Labour Day"],
  ["2027-06-01", "Madaraka Day"],
  ["2027-10-11", "Mazingira Day (observed)"],
  ["2027-10-20", "Mashujaa Day"],
  ["2027-12-13", "Jamhuri Day (observed)"],
  ["2027-12-25", "Christmas Day"],
  ["2027-12-27", "Boxing Day (observed)"],
];
export const LEAVE_TYPES: [string, number, boolean][] = [
  ["Annual Leave", 21, true],
  ["Sick Leave", 14, true],
  ["Maternity Leave", 90, true],
  ["Paternity Leave", 14, true],
  ["Compassionate Leave", 5, true],
  ["Unpaid Leave", 30, false],
];
export const COMPONENTS: [string, string, "earning" | "deduction", boolean][] = [
  ["HOUSE", "House allowance", "earning", true],
  ["COMMUTER", "Commuter allowance", "earning", true],
  ["RESP", "Responsibility allowance", "earning", true],
  ["HARDSHIP", "Boarding duty allowance", "earning", true],
  ["SACCO", "SACCO contribution", "deduction", true],
  ["LOAN", "Staff loan repayment", "deduction", true],
  ["WELFARE", "Staff welfare", "deduction", true],
];

export const STATUTORY: (StatutorySettings & { effectiveFrom: string; notes: string })[] = [
  {
    effectiveFrom: "2025-02-01",
    payeBands: [
      { upTo: 24000, rate: 0.1 },
      { upTo: 32333, rate: 0.25 },
      { upTo: 500000, rate: 0.3 },
      { upTo: 800000, rate: 0.325 },
      { upTo: null, rate: 0.35 },
    ],
    personalRelief: 2400,
    nssfRate: 0.06,
    nssfLowerLimit: 8000,
    nssfUpperLimit: 72000,
    shifRate: 0.0275,
    shifMinimum: 300,
    housingLevyRate: 0.015,
    deductShifAhlBeforePaye: true,
    notes: "NSSF Act 2013 year 3 limits. Verify against current KRA / NSSF / SHA guidance.",
  },
  {
    effectiveFrom: "2026-02-01",
    payeBands: [
      { upTo: 24000, rate: 0.1 },
      { upTo: 32333, rate: 0.25 },
      { upTo: 500000, rate: 0.3 },
      { upTo: 800000, rate: 0.325 },
      { upTo: null, rate: 0.35 },
    ],
    personalRelief: 2400,
    nssfRate: 0.06,
    nssfLowerLimit: 9000,
    nssfUpperLimit: 108000,
    shifRate: 0.0275,
    shifMinimum: 300,
    housingLevyRate: 0.015,
    deductShifAhlBeforePaye: true,
    notes: "NSSF Act 2013 year 4 limits. Verify against current KRA / NSSF / SHA guidance.",
  },
];
