// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePay, nssfContribution, payeTax, type StatutorySettings } from "./calc.ts";

const s: StatutorySettings = {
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
};
const full = { daysPayable: 30, daysInPeriod: 30, earnings: [], deductions: [] };

test("KSh 62,000 gross: hand-checked statutory deductions", () => {
  const r = calculatePay({ basicSalary: 62000, ...full }, s);
  assert.equal(r.nssfEmployee, 3720); // 9,000×6% + 53,000×6%
  assert.equal(r.shif, 1705); // 2.75%
  assert.equal(r.housingLevyEmployee, 930); // 1.5%
  assert.equal(r.taxablePay, 55645); // 62,000 − 3,720 − 1,705 − 930
  assert.equal(r.paye, 9076.85); // 2,400 + 2,083.25 + 6,993.60 − 2,400 relief
  assert.equal(r.netPay, 62000 - 3720 - 1705 - 930 - 9076.85);
});

test("low earner: relief wipes PAYE, SHIF minimum applies", () => {
  const r = calculatePay({ basicSalary: 10000, ...full }, s);
  assert.equal(r.paye, 0);
  assert.equal(r.shif, 300);
  assert.ok(r.personalRelief <= r.payeBeforeRelief);
});

test("NSSF caps at the upper limit", () => {
  assert.equal(nssfContribution(500000, s).total, 108000 * 0.06);
});

test("PAYE bands are cumulative", () => {
  assert.equal(payeTax(24000, s.payeBands), 2400);
  assert.equal(payeTax(32333, s.payeBands), 2400 + 8333 * 0.25);
});

test("mid-month joiner is prorated and non-taxable earnings stay out of PAYE", () => {
  const r = calculatePay(
    { basicSalary: 60000, daysPayable: 15, daysInPeriod: 30, earnings: [{ name: "Meal", amount: 2000, taxable: false }], deductions: [] },
    s,
  );
  assert.equal(r.basicPay, 30000);
  assert.equal(r.grossPay, 31000);
  assert.equal(r.taxablePay, round(31000 - 1000 - r.nssfEmployee - r.shif - r.housingLevyEmployee));
});

test("unpaid leave reduces basic pay and warns when net < one third", () => {
  const r = calculatePay(
    { basicSalary: 44000, ...full, unpaidLeaveDays: 2, workingDaysInPeriod: 22, deductions: [{ name: "Loan", amount: 30000 }] },
    s,
  );
  assert.equal(r.basicPay, 40000);
  assert.ok(r.warnings.length > 0);
});

test("one-off earnings are not prorated, recurring allowances are", () => {
  const r = calculatePay(
    {
      basicSalary: 60000,
      daysPayable: 15,
      daysInPeriod: 30,
      earnings: [{ name: "House", amount: 10000, taxable: true }],
      oneOffEarnings: [{ name: "Overtime", amount: 4000, taxable: true }],
      deductions: [],
    },
    s,
  );
  assert.equal(r.grossPay, 30000 + 5000 + 4000);
});

function round(n: number) {
  return Math.round(n * 100) / 100;
}
