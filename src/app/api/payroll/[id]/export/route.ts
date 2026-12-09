import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { can, type Role } from "@/lib/auth/roles";
import { readSessionUserId } from "@/lib/auth/session";
import { pool } from "@/lib/db";
import { getOrganisation } from "@/lib/org/repository";
import { getRun, runPayslips, type PayslipRow } from "@/lib/payroll/repository";

type Col = [string, (p: PayslipRow) => string | number | null];

const TYPES: Record<string, { name: string; cols: Col[] }> = {
  register: {
    name: "payroll-register",
    cols: [
      ["Employee No", (p) => p.employee_no],
      ["Name", (p) => p.employee_name],
      ["Department", (p) => p.department],
      ["Days Paid", (p) => p.days_payable],
      ["Basic Pay", (p) => p.basic_pay],
      ["Gross Pay", (p) => p.gross_pay],
      ["NSSF", (p) => p.nssf_employee],
      ["SHIF", (p) => p.shif],
      ["Housing Levy", (p) => p.housing_levy_employee],
      ["Taxable Pay", (p) => p.taxable_pay],
      ["PAYE", (p) => p.paye],
      ["Other Deductions", (p) => p.other_deductions],
      ["Total Deductions", (p) => p.total_deductions],
      ["Net Pay", (p) => p.net_pay],
      ["Employer NSSF", (p) => p.nssf_employer],
      ["Employer Housing Levy", (p) => p.housing_levy_employer],
    ],
  },
  bank: {
    name: "payment-schedule",
    cols: [
      ["Employee No", (p) => p.employee_no],
      ["Name", (p) => p.employee_name],
      ["Method", (p) => p.payment_method],
      ["Bank", (p) => p.bank_name],
      ["Account / Phone", (p) => (p.payment_method === "mpesa" ? p.mpesa_phone : p.bank_account)],
      ["Amount", (p) => p.net_pay],
    ],
  },
  paye: {
    name: "paye-schedule",
    cols: [
      ["KRA PIN", (p) => p.kra_pin],
      ["Name", (p) => p.employee_name],
      ["Gross Pay", (p) => p.gross_pay],
      ["Allowable Deductions", (p) => (Number(p.gross_pay) - Number(p.taxable_pay)).toFixed(2)],
      ["Taxable Pay", (p) => p.taxable_pay],
      ["Tax Charged", (p) => p.paye_before_relief],
      ["Personal Relief", (p) => p.personal_relief],
      ["PAYE", (p) => p.paye],
    ],
  },
  nssf: {
    name: "nssf-schedule",
    cols: [
      ["NSSF No", (p) => p.nssf_no],
      ["Name", (p) => p.employee_name],
      ["KRA PIN", (p) => p.kra_pin],
      ["Gross Pay", (p) => p.gross_pay],
      ["Employee", (p) => p.nssf_employee],
      ["Employer", (p) => p.nssf_employer],
      ["Total", (p) => (Number(p.nssf_employee) + Number(p.nssf_employer)).toFixed(2)],
    ],
  },
  shif: {
    name: "shif-schedule",
    cols: [
      ["SHIF No", (p) => p.shif_no],
      ["Name", (p) => p.employee_name],
      ["Gross Pay", (p) => p.gross_pay],
      ["SHIF", (p) => p.shif],
    ],
  },
  ahl: {
    name: "housing-levy-schedule",
    cols: [
      ["KRA PIN", (p) => p.kra_pin],
      ["Name", (p) => p.employee_name],
      ["Gross Pay", (p) => p.gross_pay],
      ["Employee", (p) => p.housing_levy_employee],
      ["Employer", (p) => p.housing_levy_employer],
      ["Total", (p) => (Number(p.housing_levy_employee) + Number(p.housing_levy_employer)).toFixed(2)],
    ],
  },
};

/** Quote a CSV cell and neutralise spreadsheet formula injection. */
function cell(v: string | number | null): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/payroll/[id]/export">) {
  const userId = await readSessionUserId();
  if (!userId) return new NextResponse("Not signed in", { status: 401 });
  const { rows } = await pool.query("SELECT role FROM users WHERE id = $1 AND is_active", [userId]);
  if (!rows[0] || !can(rows[0].role as Role, "payroll.view")) return new NextResponse("Forbidden", { status: 403 });

  const id = Number((await ctx.params).id);
  const type = request.nextUrl.searchParams.get("type") ?? "register";
  const spec = TYPES[type];
  const run = Number.isInteger(id) ? await getRun(id) : null;
  if (!spec || !run) return new NextResponse("Not found", { status: 404 });

  const [slips, org] = await Promise.all([runPayslips(id), getOrganisation()]);
  const lines = [
    [`${org.name} — ${spec.name.replace(/-/g, " ")} — ${run.period.slice(0, 7)} (${run.status})`].map(cell).join(","),
    spec.cols.map(([h]) => cell(h)).join(","),
    ...slips.map((p) => spec.cols.map(([, f]) => cell(f(p))).join(",")),
  ];
  await audit(userId, "payroll.export", "payroll_run", id, { type });
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${spec.name}-${run.period.slice(0, 7)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
