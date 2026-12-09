import "server-only";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import type { PayItem, PayslipLine, StatutorySettings } from "./calc";
import { computePeriodPay, periodBounds } from "./period";

export type RunStatus = "draft" | "processed" | "approved" | "paid";

// ───────────── Statutory settings ─────────────
export interface StatutoryRow extends StatutorySettings {
  id: number;
  effectiveFrom: string;
  notes: string | null;
}

function toSettings(r: Record<string, unknown>): StatutoryRow {
  return {
    id: r.id as number,
    effectiveFrom: r.effective_from as string,
    notes: r.notes as string | null,
    payeBands: r.paye_bands as StatutorySettings["payeBands"],
    personalRelief: Number(r.personal_relief),
    nssfRate: Number(r.nssf_rate),
    nssfLowerLimit: Number(r.nssf_lower_limit),
    nssfUpperLimit: Number(r.nssf_upper_limit),
    shifRate: Number(r.shif_rate),
    shifMinimum: Number(r.shif_minimum),
    housingLevyRate: Number(r.housing_levy_rate),
    deductShifAhlBeforePaye: r.deduct_shif_ahl_before_paye as boolean,
  };
}

export async function listStatutorySettings(): Promise<StatutoryRow[]> {
  const { rows } = await pool.query("SELECT * FROM statutory_settings ORDER BY effective_from DESC");
  return rows.map(toSettings);
}

export async function settingsForPeriod(period: string, db: Pick<PoolClient, "query"> = pool): Promise<StatutoryRow | null> {
  const { rows } = await db.query(
    "SELECT * FROM statutory_settings WHERE effective_from <= $1 ORDER BY effective_from DESC LIMIT 1",
    [`${period}-01`],
  );
  return rows[0] ? toSettings(rows[0]) : null;
}

export async function saveStatutorySettings(s: StatutorySettings & { effectiveFrom: string; notes: string | null }) {
  await pool.query(
    `INSERT INTO statutory_settings (effective_from, paye_bands, personal_relief, nssf_rate, nssf_lower_limit, nssf_upper_limit,
       shif_rate, shif_minimum, housing_levy_rate, deduct_shif_ahl_before_paye, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (effective_from) DO UPDATE SET paye_bands = EXCLUDED.paye_bands, personal_relief = EXCLUDED.personal_relief,
       nssf_rate = EXCLUDED.nssf_rate, nssf_lower_limit = EXCLUDED.nssf_lower_limit, nssf_upper_limit = EXCLUDED.nssf_upper_limit,
       shif_rate = EXCLUDED.shif_rate, shif_minimum = EXCLUDED.shif_minimum, housing_levy_rate = EXCLUDED.housing_levy_rate,
       deduct_shif_ahl_before_paye = EXCLUDED.deduct_shif_ahl_before_paye, notes = EXCLUDED.notes`,
    [s.effectiveFrom, JSON.stringify(s.payeBands), s.personalRelief, s.nssfRate, s.nssfLowerLimit, s.nssfUpperLimit,
      s.shifRate, s.shifMinimum, s.housingLevyRate, s.deductShifAhlBeforePaye, s.notes],
  );
}

// ───────────── Pay components & salary structures ─────────────
export interface PayComponent {
  id: number;
  code: string;
  name: string;
  kind: "earning" | "deduction";
  taxable: boolean;
  is_active: boolean;
}

export async function listComponents(activeOnly = false): Promise<PayComponent[]> {
  const { rows } = await pool.query(
    `SELECT * FROM pay_components ${activeOnly ? "WHERE is_active" : ""} ORDER BY kind DESC, name`,
  );
  return rows;
}

export async function saveComponent(c: Omit<PayComponent, "id"> & { id: number | null }) {
  if (c.id)
    await pool.query("UPDATE pay_components SET code=$2, name=$3, kind=$4, taxable=$5, is_active=$6 WHERE id=$1", [
      c.id, c.code, c.name, c.kind, c.taxable, c.is_active,
    ]);
  else
    await pool.query("INSERT INTO pay_components (code, name, kind, taxable, is_active) VALUES ($1,$2,$3,$4,$5)", [
      c.code, c.name, c.kind, c.taxable, c.is_active,
    ]);
}

export async function salaryList() {
  const { rows } = await pool.query(
    `SELECT e.id, e.employee_no, e.first_name || ' ' || e.last_name AS name, d.name AS department, e.employment_type,
            e.basic_salary,
            coalesce(sum(i.amount) FILTER (WHERE c.kind = 'earning'), 0) AS allowances,
            coalesce(sum(i.amount) FILTER (WHERE c.kind = 'deduction'), 0) AS deductions
       FROM employees e
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN employee_pay_items i ON i.employee_id = e.id
       LEFT JOIN pay_components c ON c.id = i.component_id AND c.is_active
      WHERE e.status <> 'terminated'
      GROUP BY e.id, d.name ORDER BY e.first_name`,
  );
  return rows as {
    id: number; employee_no: string; name: string; department: string | null; employment_type: string;
    basic_salary: string; allowances: string; deductions: string;
  }[];
}

export async function getEmployeePayItems(employeeId: number) {
  const { rows } = await pool.query(
    `SELECT c.id AS component_id, c.code, c.name, c.kind, c.taxable, i.amount
       FROM pay_components c
       LEFT JOIN employee_pay_items i ON i.component_id = c.id AND i.employee_id = $1
      WHERE c.is_active OR i.amount IS NOT NULL
      ORDER BY c.kind DESC, c.name`,
    [employeeId],
  );
  return rows as { component_id: number; code: string; name: string; kind: string; taxable: boolean; amount: string | null }[];
}

export async function setEmployeePay(employeeId: number, basic: number, items: { componentId: number; amount: number }[]) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE employees SET basic_salary = $2, updated_at = now() WHERE id = $1", [employeeId, basic]);
    await client.query("DELETE FROM employee_pay_items WHERE employee_id = $1", [employeeId]);
    for (const it of items.filter((i) => i.amount > 0))
      await client.query("INSERT INTO employee_pay_items VALUES ($1,$2,$3)", [employeeId, it.componentId, it.amount]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// ───────────── Payroll runs ─────────────
export interface RunSummary {
  id: number;
  period: string; // YYYY-MM-01
  status: RunStatus;
  payment_date: string | null;
  notes: string | null;
  employees: number;
  gross: string;
  net: string;
  paye: string;
  nssf: string;
  shif: string;
  housing_levy: string;
  employer_cost: string;
  created_by_name: string | null;
  processed_by: number | null;
  processed_by_name: string | null;
  processed_at: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  paid_by_name: string | null;
  paid_at: string | null;
}

const RUN_SELECT = `
  SELECT r.id, r.period, r.status, r.payment_date, r.notes, r.processed_by, r.processed_at, r.approved_at, r.paid_at,
         cu.display_name AS created_by_name, pu.display_name AS processed_by_name,
         au.display_name AS approved_by_name, xu.display_name AS paid_by_name,
         count(p.id)::int AS employees,
         coalesce(sum(p.gross_pay),0) AS gross, coalesce(sum(p.net_pay),0) AS net, coalesce(sum(p.paye),0) AS paye,
         coalesce(sum(p.nssf_employee + p.nssf_employer),0) AS nssf, coalesce(sum(p.shif),0) AS shif,
         coalesce(sum(p.housing_levy_employee + p.housing_levy_employer),0) AS housing_levy,
         coalesce(sum(p.gross_pay + p.nssf_employer + p.housing_levy_employer),0) AS employer_cost
    FROM payroll_runs r
    LEFT JOIN payslips p ON p.run_id = r.id
    LEFT JOIN users cu ON cu.id = r.created_by
    LEFT JOIN users pu ON pu.id = r.processed_by
    LEFT JOIN users au ON au.id = r.approved_by
    LEFT JOIN users xu ON xu.id = r.paid_by`;

export async function listRuns(year?: number): Promise<RunSummary[]> {
  const { rows } = await pool.query(
    `${RUN_SELECT} ${year ? "WHERE extract(year FROM r.period) = $1" : ""}
     GROUP BY r.id, cu.id, pu.id, au.id, xu.id ORDER BY r.period DESC`,
    year ? [year] : [],
  );
  return rows;
}

export async function getRun(id: number): Promise<RunSummary | null> {
  const { rows } = await pool.query(`${RUN_SELECT} WHERE r.id = $1 GROUP BY r.id, cu.id, pu.id, au.id, xu.id`, [id]);
  return rows[0] ?? null;
}

export async function createRun(period: string, userId: number, paymentDate: string | null) {
  const { rows } = await pool.query(
    "INSERT INTO payroll_runs (period, created_by, payment_date) VALUES ($1, $2, $3) RETURNING id",
    [`${period}-01`, userId, paymentDate],
  );
  return rows[0].id as number;
}

export async function deleteDraftRun(id: number) {
  const { rowCount } = await pool.query("DELETE FROM payroll_runs WHERE id = $1 AND status IN ('draft','processed')", [id]);
  return (rowCount ?? 0) > 0;
}

export interface PayslipRow {
  id: number;
  run_id: number;
  employee_id: number;
  employee_name: string;
  employee_no: string;
  department: string | null;
  position: string | null;
  kra_pin: string | null;
  nssf_no: string | null;
  shif_no: string | null;
  payment_method: string | null;
  bank_name: string | null;
  bank_account: string | null;
  mpesa_phone: string | null;
  days_payable: string;
  days_in_period: number;
  basic_pay: string;
  gross_pay: string;
  taxable_pay: string;
  nssf_employee: string;
  nssf_employer: string;
  shif: string;
  housing_levy_employee: string;
  housing_levy_employer: string;
  paye_before_relief: string;
  personal_relief: string;
  paye: string;
  other_deductions: string;
  total_deductions: string;
  net_pay: string;
  lines: PayslipLine[];
  period: string;
  run_status: RunStatus;
  payment_date: string | null;
}

const PAYSLIP_SELECT = `SELECT p.*, r.period, r.status AS run_status, r.payment_date FROM payslips p JOIN payroll_runs r ON r.id = p.run_id`;

export async function runPayslips(runId: number): Promise<PayslipRow[]> {
  const { rows } = await pool.query(`${PAYSLIP_SELECT} WHERE p.run_id = $1 ORDER BY p.department, p.employee_name`, [runId]);
  return rows;
}

export async function getPayslip(id: number): Promise<PayslipRow | null> {
  const { rows } = await pool.query(`${PAYSLIP_SELECT} WHERE p.id = $1`, [id]);
  return rows[0] ?? null;
}

/** Payslips released to the employee (approved or paid runs only). */
export async function employeePayslips(employeeId: number, year?: number): Promise<PayslipRow[]> {
  const { rows } = await pool.query(
    `${PAYSLIP_SELECT} WHERE p.employee_id = $1 AND r.status IN ('approved','paid')
       ${year ? "AND extract(year FROM r.period) = $2" : ""} ORDER BY r.period DESC`,
    year ? [employeeId, year] : [employeeId],
  );
  return rows;
}

export async function payslipYears(employeeId: number): Promise<number[]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT extract(year FROM r.period)::int AS y FROM payslips p JOIN payroll_runs r ON r.id = p.run_id
      WHERE p.employee_id = $1 AND r.status IN ('approved','paid') ORDER BY y DESC`,
    [employeeId],
  );
  return rows.map((r) => r.y);
}

// ───────────── Adjustments ─────────────
export async function listAdjustments(runId: number) {
  const { rows } = await pool.query(
    `SELECT a.*, e.first_name || ' ' || e.last_name AS employee_name, e.employee_no
       FROM payroll_adjustments a JOIN employees e ON e.id = a.employee_id WHERE a.run_id = $1 ORDER BY a.id`,
    [runId],
  );
  return rows as { id: number; employee_id: number; employee_name: string; employee_no: string; kind: string; name: string; amount: string; taxable: boolean }[];
}

export async function addAdjustment(runId: number, employeeId: number, kind: string, name: string, amount: number, taxable: boolean, userId: number) {
  await pool.query(
    `INSERT INTO payroll_adjustments (run_id, employee_id, kind, name, amount, taxable, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [runId, employeeId, kind, name, amount, taxable, userId],
  );
  // Any change invalidates calculated payslips.
  await pool.query("UPDATE payroll_runs SET status = 'draft' WHERE id = $1 AND status = 'processed'", [runId]);
}

export async function deleteAdjustment(runId: number, id: number) {
  await pool.query("DELETE FROM payroll_adjustments WHERE id = $1 AND run_id = $2", [id, runId]);
  await pool.query("UPDATE payroll_runs SET status = 'draft' WHERE id = $1 AND status = 'processed'", [runId]);
}

// ───────────── Processing ─────────────
export async function processRun(runId: number, userId: number): Promise<{ count: number; warnings: string[] }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const run = (await client.query("SELECT * FROM payroll_runs WHERE id = $1 FOR UPDATE", [runId])).rows[0];
    if (!run) throw new Error("Payroll run not found.");
    if (!["draft", "processed"].includes(run.status)) throw new Error("Only draft or processed payrolls can be recalculated.");
    const period = (run.period as string).slice(0, 7);
    const { start, end } = periodBounds(period);
    const settings = await settingsForPeriod(period, client);
    if (!settings) throw new Error(`No statutory settings are effective for ${period}.`);

    const employees = (
      await client.query(
        `SELECT e.*, d.name AS dept, p.title AS pos FROM employees e
           LEFT JOIN departments d ON d.id = e.department_id LEFT JOIN positions p ON p.id = e.position_id
          WHERE e.date_joined <= $2 AND (e.termination_date IS NULL OR e.termination_date >= $1) AND e.basic_salary > 0
          ORDER BY e.id`,
        [start, end],
      )
    ).rows;
    const items = (
      await client.query(
        `SELECT i.employee_id, i.amount, c.name, c.kind, c.taxable FROM employee_pay_items i
           JOIN pay_components c ON c.id = i.component_id WHERE c.is_active`,
      )
    ).rows;
    const adjustments = (await client.query("SELECT * FROM payroll_adjustments WHERE run_id = $1", [runId])).rows;
    const unpaid = (
      await client.query(
        `SELECT l.employee_id, l.start_date AS start, l.end_date AS end FROM leave_requests l
           JOIN leave_types t ON t.id = l.leave_type_id
          WHERE l.status = 'approved' AND NOT t.is_paid AND l.start_date <= $2 AND l.end_date >= $1`,
        [start, end],
      )
    ).rows;
    const holidays = new Set(
      (await client.query<{ d: string }>("SELECT holiday_date AS d FROM holidays WHERE holiday_date BETWEEN $1 AND $2", [start, end])).rows.map(
        (r) => r.d,
      ),
    );

    await client.query("DELETE FROM payslips WHERE run_id = $1", [runId]);
    const warnings: string[] = [];
    let count = 0;
    for (const e of employees) {
      const mine = items.filter((i) => i.employee_id === e.id);
      const adj = adjustments.filter((a) => a.employee_id === e.id);
      const earnings: PayItem[] = mine
        .filter((i) => i.kind === "earning")
        .map((i) => ({ name: i.name, amount: Number(i.amount), taxable: i.taxable }));
      const deductions: PayItem[] = mine.filter((i) => i.kind === "deduction").map((i) => ({ name: i.name, amount: Number(i.amount) }));
      const oneOffEarnings = adj.filter((a) => a.kind === "earning").map((a) => ({ name: a.name, amount: Number(a.amount), taxable: a.taxable }));
      const oneOffDeductions = adj.filter((a) => a.kind === "deduction").map((a) => ({ name: a.name, amount: Number(a.amount) }));

      const final = computePeriodPay(
        period,
        {
          basicSalary: Number(e.basic_salary),
          dateJoined: e.date_joined,
          terminationDate: e.termination_date,
          earnings,
          oneOffEarnings,
          deductions: [...deductions, ...oneOffDeductions],
          unpaidLeave: unpaid.filter((u) => u.employee_id === e.id),
        },
        settings,
        holidays,
      );
      if (!final) continue;
      for (const w of final.warnings) warnings.push(`${e.first_name} ${e.last_name}: ${w}`);
      await client.query(
        `INSERT INTO payslips (run_id, employee_id, employee_name, employee_no, department, position, kra_pin, nssf_no, shif_no,
           payment_method, bank_name, bank_account, mpesa_phone, days_payable, days_in_period, basic_pay, gross_pay, taxable_pay,
           nssf_employee, nssf_employer, shif, housing_levy_employee, housing_levy_employer, paye_before_relief, personal_relief,
           paye, other_deductions, total_deductions, net_pay, lines)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)`,
        [
          runId, e.id, `${e.first_name} ${e.last_name}`, e.employee_no, e.dept, e.pos, e.kra_pin, e.nssf_no, e.shif_no,
          e.payment_method, e.bank_name, e.bank_account, e.mpesa_phone, final.daysPayable, final.daysInPeriod,
          final.basicPay, final.grossPay, final.taxablePay, final.nssfEmployee, final.nssfEmployer, final.shif,
          final.housingLevyEmployee, final.housingLevyEmployer, final.payeBeforeRelief, final.personalRelief, final.paye,
          final.otherDeductions, final.totalDeductions, final.netPay, JSON.stringify(final.lines),
        ],
      );
      count++;
    }
    await client.query(
      `UPDATE payroll_runs SET status = 'processed', processed_by = $2, processed_at = now(),
         approved_by = NULL, approved_at = NULL WHERE id = $1`,
      [runId, userId],
    );
    await client.query("COMMIT");
    return { count, warnings };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** Moves a run between statuses; returns false if it was not in an allowed starting status. */
export async function transitionRun(
  id: number,
  from: RunStatus[],
  to: Exclude<RunStatus, "processed">,
  userId: number,
  paymentDate?: string | null,
): Promise<boolean> {
  const sql = {
    draft: ["UPDATE payroll_runs SET status = 'draft', approved_by = NULL, approved_at = NULL WHERE id = $1 AND status = ANY($2)", [id, from]],
    approved: ["UPDATE payroll_runs SET status = 'approved', approved_by = $3, approved_at = now() WHERE id = $1 AND status = ANY($2)", [id, from, userId]],
    paid: [
      "UPDATE payroll_runs SET status = 'paid', paid_by = $3, paid_at = now(), payment_date = coalesce($4, payment_date) WHERE id = $1 AND status = ANY($2)",
      [id, from, userId, paymentDate ?? null],
    ],
  } as const;
  const [text, params] = sql[to];
  const { rowCount } = await pool.query(text, [...params]);
  return (rowCount ?? 0) > 0;
}

// ───────────── P9 & reports ─────────────
export async function p9Rows(employeeId: number, year: number) {
  const { rows } = await pool.query(
    `SELECT r.period, p.basic_pay, p.gross_pay, p.gross_pay - p.basic_pay AS benefits, p.nssf_employee, p.shif,
            p.housing_levy_employee, p.taxable_pay, p.paye_before_relief, p.personal_relief, p.paye
       FROM payslips p JOIN payroll_runs r ON r.id = p.run_id
      WHERE p.employee_id = $1 AND extract(year FROM r.period) = $2 AND r.status IN ('approved','paid')
      ORDER BY r.period`,
    [employeeId, year],
  );
  return rows as Record<string, string>[];
}

export async function monthlyTotals(year: number) {
  const { rows } = await pool.query(
    `SELECT r.id, r.period, r.status, count(p.id)::int AS employees, sum(p.gross_pay) AS gross, sum(p.net_pay) AS net,
            sum(p.paye) AS paye, sum(p.nssf_employee) AS nssf_ee, sum(p.nssf_employer) AS nssf_er, sum(p.shif) AS shif,
            sum(p.housing_levy_employee) AS ahl_ee, sum(p.housing_levy_employer) AS ahl_er,
            sum(p.other_deductions) AS other,
            sum(p.gross_pay + p.nssf_employer + p.housing_levy_employer) AS employer_cost
       FROM payroll_runs r JOIN payslips p ON p.run_id = r.id
      WHERE extract(year FROM r.period) = $1
      GROUP BY r.id ORDER BY r.period`,
    [year],
  );
  return rows as Record<string, string>[] & { id: number }[];
}

export async function departmentCost(runId: number) {
  const { rows } = await pool.query(
    `SELECT coalesce(department, 'Unassigned') AS department, count(*)::int AS employees, sum(gross_pay) AS gross,
            sum(net_pay) AS net, sum(gross_pay + nssf_employer + housing_levy_employer) AS cost
       FROM payslips WHERE run_id = $1 GROUP BY department ORDER BY cost DESC`,
    [runId],
  );
  return rows as { department: string; employees: number; gross: string; net: string; cost: string }[];
}

export async function latestRun(): Promise<RunSummary | null> {
  const runs = await listRuns();
  return runs[0] ?? null;
}
