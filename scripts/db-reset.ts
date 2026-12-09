// Rebuilds the eazy_hr database from db/schema.sql and loads ILLUSTRATIVE demo data:
// organisation structure, employees, user accounts for every role, attendance, leave,
// salary structures, statutory settings, Jan–Nov 2026 payroll, requests and announcements.
//
//   npm run db:reset
//
// WARNING: drops every table in the configured database. Demo/development use only.
// Every demo account gets the password in SEED_USER_PASSWORD (.env).
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { hashPassword } from "../src/lib/auth/password.ts";
import { COMPONENTS, HOLIDAYS, LEAVE_TYPES, STATUTORY } from "./reference-data.ts";
import { computePeriodPay, periodBounds, workingDays } from "../src/lib/payroll/period.ts";

process.loadEnvFile(path.resolve(".env"));
const isProduction = process.env.APP_ENV === "production" || process.env.NODE_ENV === "production";
if (isProduction && process.env.ALLOW_DB_RESET !== "yes") {
  throw new Error("Refusing to erase a production database. Use \"npm run db:setup\" for a clean install, or set ALLOW_DB_RESET=yes to override.");
}
const database = process.env.PGDATABASE || "eazy_hr";
if (!/^[a-z_][a-z0-9_]*$/.test(database)) throw new Error(`Unsafe database name: ${database}`);
const seedPassword = process.env.SEED_USER_PASSWORD;
if (!seedPassword) throw new Error("Set SEED_USER_PASSWORD in .env before seeding.");

const TODAY = "2026-12-09";
const ATTENDANCE_END = "2026-12-08";
const EMAIL_DOMAIN = "dunnmungai.test";

// ───────────── deterministic random ─────────────
let seed = 20261209;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const digits = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join("");
const pad = (n: number) => String(n).padStart(2, "0");
const toTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

// ───────────── reference data ─────────────
const BRANCHES = [
  ["Main Campus", "Ruiru, Kiambu County"],
  ["Juja Campus", "Juja, Kiambu County"],
  ["Thika Campus", "Thika, Kiambu County"],
];
const DEPARTMENTS = ["Administration", "Academics", "Finance", "Human Resources", "Boarding & Welfare", "Transport", "ICT"];
const POSITIONS: [string, string, string, number][] = [
  ["Principal", "Administration", "M1", 1],
  ["Deputy Principal", "Administration", "M2", 2],
  ["School Secretary", "Administration", "S2", 2],
  ["Head of Department", "Academics", "T1", 4],
  ["Teacher", "Academics", "T2", 18],
  ["Accountant", "Finance", "P2", 2],
  ["Payroll Officer", "Finance", "P2", 1],
  ["HR Manager", "Human Resources", "M2", 1],
  ["HR Assistant", "Human Resources", "S1", 1],
  ["Matron", "Boarding & Welfare", "S2", 3],
  ["Cook", "Boarding & Welfare", "S3", 4],
  ["Driver", "Transport", "S3", 4],
  ["ICT Officer", "ICT", "P3", 1],
];
const BANKS = [
  ["Equity Bank", "Ruiru"],
  ["KCB Bank", "Thika"],
  ["Co-operative Bank", "Juja"],
  ["NCBA Bank", "Ruiru"],
];

// [first, last, gender, dept, position, branch, type, basic, joined, role?, extra pay items]
type Emp = {
  first: string;
  last: string;
  gender: "male" | "female";
  dept: string;
  position: string;
  branch: string;
  type: "permanent" | "contract" | "casual" | "intern";
  basic: number;
  joined: string;
  role?: "hr" | "payroll" | "manager";
  items: Record<string, number>;
  status?: "active" | "terminated" | "suspended";
  termination?: string;
};
const EMPLOYEES: Emp[] = [
  { first: "Samuel", last: "Kamau", gender: "male", dept: "Administration", position: "Principal", branch: "Main Campus", type: "permanent", basic: 165000, joined: "2015-01-05", role: "manager", items: { HOUSE: 35000, COMMUTER: 10000, RESP: 20000, SACCO: 10000, WELFARE: 500 } },
  { first: "Mary", last: "Njeri", gender: "female", dept: "Administration", position: "Deputy Principal", branch: "Main Campus", type: "permanent", basic: 118000, joined: "2017-05-02", items: { HOUSE: 25000, COMMUTER: 8000, RESP: 12000, SACCO: 6000, WELFARE: 500 } },
  { first: "Grace", last: "Wanjiru", gender: "female", dept: "Human Resources", position: "HR Manager", branch: "Main Campus", type: "permanent", basic: 98000, joined: "2018-02-12", role: "hr", items: { HOUSE: 20000, COMMUTER: 6000, SACCO: 5000, WELFARE: 500 } },
  { first: "Peter", last: "Otieno", gender: "male", dept: "Finance", position: "Payroll Officer", branch: "Main Campus", type: "permanent", basic: 76000, joined: "2019-08-01", role: "payroll", items: { HOUSE: 15000, COMMUTER: 5000, SACCO: 4000, WELFARE: 500 } },
  { first: "James", last: "Mwangi", gender: "male", dept: "Academics", position: "Teacher", branch: "Main Campus", type: "permanent", basic: 50000, joined: "2021-01-04", items: { HOUSE: 8000, COMMUTER: 4000, WELFARE: 500 } },
  { first: "Faith", last: "Achieng", gender: "female", dept: "Academics", position: "Head of Department", branch: "Main Campus", type: "permanent", basic: 72000, joined: "2016-01-11", items: { HOUSE: 12000, COMMUTER: 4000, RESP: 6000, SACCO: 5000, WELFARE: 500 } },
  { first: "Daniel", last: "Kiprop", gender: "male", dept: "Academics", position: "Teacher", branch: "Juja Campus", type: "permanent", basic: 52000, joined: "2020-05-04", items: { HOUSE: 8000, COMMUTER: 4000, LOAN: 5000, WELFARE: 500 } },
  { first: "Esther", last: "Mutua", gender: "female", dept: "Academics", position: "Teacher", branch: "Juja Campus", type: "permanent", basic: 48000, joined: "2022-01-03", items: { HOUSE: 8000, COMMUTER: 4000, WELFARE: 500 } },
  { first: "Kevin", last: "Odhiambo", gender: "male", dept: "Academics", position: "Teacher", branch: "Thika Campus", type: "contract", basic: 42000, joined: "2024-09-02", items: { HOUSE: 6000, COMMUTER: 3000 } },
  { first: "Lucy", last: "Wambui", gender: "female", dept: "Academics", position: "Teacher", branch: "Thika Campus", type: "permanent", basic: 55000, joined: "2019-01-07", items: { HOUSE: 8000, COMMUTER: 4000, SACCO: 3000, WELFARE: 500 } },
  { first: "Brian", last: "Kariuki", gender: "male", dept: "Academics", position: "Teacher", branch: "Main Campus", type: "intern", basic: 25000, joined: "2026-05-04", items: { COMMUTER: 3000 } },
  { first: "Agnes", last: "Chebet", gender: "female", dept: "Academics", position: "Teacher", branch: "Main Campus", type: "permanent", basic: 51000, joined: "2026-03-16", items: { HOUSE: 8000, COMMUTER: 4000, WELFARE: 500 } },
  { first: "Joseph", last: "Ndungu", gender: "male", dept: "Finance", position: "Accountant", branch: "Main Campus", type: "permanent", basic: 82000, joined: "2018-06-04", items: { HOUSE: 15000, COMMUTER: 5000, SACCO: 4000, WELFARE: 500 } },
  { first: "Ann", last: "Muthoni", gender: "female", dept: "Human Resources", position: "HR Assistant", branch: "Main Campus", type: "contract", basic: 38000, joined: "2023-02-01", items: { HOUSE: 5000, COMMUTER: 3000, WELFARE: 500 } },
  { first: "Rose", last: "Nyambura", gender: "female", dept: "Boarding & Welfare", position: "Matron", branch: "Main Campus", type: "permanent", basic: 32000, joined: "2017-09-04", items: { HOUSE: 5000, HARDSHIP: 4000, WELFARE: 500 } },
  { first: "Margaret", last: "Akinyi", gender: "female", dept: "Boarding & Welfare", position: "Matron", branch: "Juja Campus", type: "permanent", basic: 30000, joined: "2020-01-06", items: { HOUSE: 5000, HARDSHIP: 4000, WELFARE: 500 } },
  { first: "John", last: "Kimani", gender: "male", dept: "Boarding & Welfare", position: "Cook", branch: "Main Campus", type: "permanent", basic: 24000, joined: "2016-03-01", items: { HOUSE: 3000, WELFARE: 300 } },
  { first: "Paul", last: "Wekesa", gender: "male", dept: "Boarding & Welfare", position: "Cook", branch: "Thika Campus", type: "casual", basic: 18000, joined: "2025-01-06", items: {} },
  { first: "Stephen", last: "Mutiso", gender: "male", dept: "Transport", position: "Driver", branch: "Main Campus", type: "permanent", basic: 30000, joined: "2018-01-08", items: { HOUSE: 4000, LOAN: 3000, WELFARE: 300 } },
  { first: "Charles", last: "Omondi", gender: "male", dept: "Transport", position: "Driver", branch: "Juja Campus", type: "permanent", basic: 29000, joined: "2021-07-05", items: { HOUSE: 4000, WELFARE: 300 } },
  { first: "Dennis", last: "Kibet", gender: "male", dept: "ICT", position: "ICT Officer", branch: "Main Campus", type: "permanent", basic: 68000, joined: "2022-04-04", items: { HOUSE: 12000, COMMUTER: 4000, WELFARE: 500 } },
  { first: "Caroline", last: "Waithera", gender: "female", dept: "Administration", position: "School Secretary", branch: "Main Campus", type: "permanent", basic: 36000, joined: "2019-10-01", items: { HOUSE: 5000, COMMUTER: 3000, WELFARE: 300 } },
  { first: "Victor", last: "Maina", gender: "male", dept: "Academics", position: "Teacher", branch: "Juja Campus", type: "contract", basic: 45000, joined: "2023-01-09", status: "terminated", termination: "2026-08-31", items: { HOUSE: 6000, COMMUTER: 3000 } },
];

// Leave: [employee last name, type, start, end, status, reason]
const LEAVE: [string, string, string, string, string, string][] = [
  ["Mwangi", "Annual Leave", "2026-08-03", "2026-08-07", "approved", "Family visit"],
  ["Mwangi", "Sick Leave", "2026-09-10", "2026-09-11", "approved", "Flu"],
  ["Mwangi", "Annual Leave", "2026-12-14", "2026-12-18", "pending", "End of year break"],
  ["Achieng", "Annual Leave", "2026-12-07", "2026-12-11", "approved", "Holiday"],
  ["Kiprop", "Annual Leave", "2026-12-15", "2026-12-23", "pending", "Travel upcountry"],
  ["Wambui", "Sick Leave", "2026-11-03", "2026-11-04", "approved", "Medical appointment"],
  ["Ndungu", "Annual Leave", "2026-12-21", "2026-12-31", "pending", "Christmas holiday"],
  ["Nyambura", "Compassionate Leave", "2026-10-26", "2026-10-28", "approved", "Bereavement"],
  ["Mutiso", "Unpaid Leave", "2026-11-16", "2026-11-18", "approved", "Personal matters"],
  ["Odhiambo", "Annual Leave", "2026-07-20", "2026-07-24", "rejected", "Clashes with examinations"],
  ["Chebet", "Maternity Leave", "2026-12-01", "2027-02-28", "approved", "Maternity"],
];

async function main() {
  // Create the database if needed, then rebuild the schema from scratch.
  const admin = new pg.Client({ database: "postgres" });
  await admin.connect();
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [database]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE ${database}`);
  await admin.end();

  pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
  const db = new pg.Client({ database });
  await db.connect();
  const q = (sql: string, params: unknown[] = []) => db.query(sql, params);

  await q("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await q(await readFile(path.resolve("db/schema.sql"), "utf8"));
  await q("BEGIN");

  await q(
    `INSERT INTO organisation (name, kra_pin, nssf_employer_no, address, phone, email)
     VALUES ('Dunn Mungai Group of Schools', 'P051234567X', 'NSSF-ER-104455', 'P.O. Box 1200-00232, Ruiru', '+254 700 000 000', 'info@${EMAIL_DOMAIN}')`,
  );

  const branchId: Record<string, number> = {};
  for (const [name, location] of BRANCHES)
    branchId[name] = (await q("INSERT INTO branches (name, location) VALUES ($1, $2) RETURNING id", [name, location])).rows[0].id;
  const deptId: Record<string, number> = {};
  for (const name of DEPARTMENTS)
    deptId[name] = (await q("INSERT INTO departments (name) VALUES ($1) RETURNING id", [name])).rows[0].id;
  const positionId: Record<string, number> = {};
  for (const [title, dept, grade, count] of POSITIONS)
    positionId[title] = (
      await q("INSERT INTO positions (title, department_id, grade, approved_count) VALUES ($1, $2, $3, $4) RETURNING id", [
        title,
        deptId[dept],
        grade,
        count,
      ])
    ).rows[0].id;

  for (const [d, n] of HOLIDAYS) await q("INSERT INTO holidays VALUES ($1, $2)", [d, n]);
  const holidaySet = new Set(HOLIDAYS.map(([d]) => d));

  const leaveTypeId: Record<string, number> = {};
  for (const [name, days, paid] of LEAVE_TYPES)
    leaveTypeId[name] = (
      await q("INSERT INTO leave_types (name, days_per_year, is_paid) VALUES ($1, $2, $3) RETURNING id", [name, days, paid])
    ).rows[0].id;

  const componentId: Record<string, number> = {};
  for (const [code, name, kind, taxable] of COMPONENTS)
    componentId[code] = (
      await q("INSERT INTO pay_components (code, name, kind, taxable) VALUES ($1, $2, $3, $4) RETURNING id", [code, name, kind, taxable])
    ).rows[0].id;

  for (const s of STATUTORY)
    await q(
      `INSERT INTO statutory_settings (effective_from, paye_bands, personal_relief, nssf_rate, nssf_lower_limit,
         nssf_upper_limit, shif_rate, shif_minimum, housing_levy_rate, deduct_shif_ahl_before_paye, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [s.effectiveFrom, JSON.stringify(s.payeBands), s.personalRelief, s.nssfRate, s.nssfLowerLimit, s.nssfUpperLimit,
        s.shifRate, s.shifMinimum, s.housingLevyRate, s.deductShifAhlBeforePaye, s.notes],
    );

  // Employees and user accounts
  const passwordHash = await hashPassword(seedPassword!);
  const adminUser = (
    await q(
      `INSERT INTO users (email, password_hash, role, display_name) VALUES ($1, $2, 'admin', 'System Administrator') RETURNING id`,
      [`admin@${EMAIL_DOMAIN}`, passwordHash],
    )
  ).rows[0].id as number;

  const empId: Record<string, number> = {};
  const userIdByLast: Record<string, number> = {};
  for (const [i, e] of EMPLOYEES.entries()) {
    const [bank, bankBranch] = pick(BANKS);
    const email = `${e.first}.${e.last}@${EMAIL_DOMAIN}`.toLowerCase();
    const row = await q(
      `INSERT INTO employees (employee_no, first_name, last_name, gender, date_of_birth, national_id, kra_pin, nssf_no, shif_no,
         email, phone, address, next_of_kin_name, next_of_kin_phone, branch_id, department_id, position_id, employment_type,
         status, date_joined, contract_end_date, termination_date, basic_salary, payment_method, bank_name, bank_branch, bank_account)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'bank',$24,$25,$26)
       RETURNING id`,
      [
        `EMP-${String(i === 4 ? 42 : 100 + i).padStart(4, "0")}`,
        e.first,
        e.last,
        e.gender,
        `19${70 + Math.floor(rand() * 28)}-${pad(1 + Math.floor(rand() * 12))}-${pad(1 + Math.floor(rand() * 28))}`,
        digits(8),
        `A0${digits(8)}${String.fromCharCode(65 + Math.floor(rand() * 26))}`,
        digits(10),
        `CR${digits(9)}-${digits(1)}`,
        email,
        `+254 7${digits(2)} ${digits(3)} ${digits(3)}`,
        `${pick(["Ruiru", "Juja", "Thika", "Kahawa"])}, Kiambu County`,
        `${pick(["Jane", "John", "Alice", "David", "Ruth"])} ${e.last}`,
        `+254 7${digits(2)} ${digits(3)} ${digits(3)}`,
        branchId[e.branch],
        deptId[e.dept],
        positionId[e.position],
        e.type,
        e.status ?? "active",
        e.joined,
        e.type === "contract" ? "2027-08-31" : null,
        e.termination ?? null,
        e.basic,
        bank,
        bankBranch,
        digits(12),
      ],
    );
    const id = row.rows[0].id as number;
    empId[e.last] = id;
    for (const [code, amount] of Object.entries(e.items))
      await q("INSERT INTO employee_pay_items VALUES ($1, $2, $3)", [id, componentId[code], amount]);
    const user = await q(
      `INSERT INTO users (email, password_hash, role, employee_id, display_name, is_active) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [email, passwordHash, e.role ?? "employee", id, `${e.first} ${e.last}`, e.status !== "terminated"],
    );
    userIdByLast[e.last] = user.rows[0].id;
  }

  // Department heads
  const heads: Record<string, string> = {
    Administration: "Kamau",
    Academics: "Kamau",
    Finance: "Ndungu",
    "Human Resources": "Wanjiru",
    "Boarding & Welfare": "Nyambura",
    Transport: "Mutiso",
    ICT: "Kibet",
  };
  for (const [dept, last] of Object.entries(heads))
    await q("UPDATE departments SET head_employee_id = $1 WHERE id = $2", [empId[last], deptId[dept]]);

  // Leave requests
  const leaveRanges: Record<number, { start: string; end: string; paid: boolean }[]> = {};
  for (const [last, type, start, end, status, reason] of LEAVE) {
    const days = workingDays(start, end, holidaySet).length;
    const reviewed = status === "approved" || status === "rejected";
    await q(
      `INSERT INTO leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, status, reviewed_by, reviewed_at, review_note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        empId[last],
        leaveTypeId[type],
        start,
        end,
        days,
        reason,
        status,
        reviewed ? userIdByLast.Wanjiru : null,
        reviewed ? `${start}T09:00:00+03:00` : null,
        status === "rejected" ? "Please reschedule after examinations." : null,
        `${start.slice(0, 8)}01T10:00:00+03:00`,
      ],
    );
    if (status === "approved") {
      (leaveRanges[empId[last]] ??= []).push({ start, end, paid: type !== "Unpaid Leave" });
    }
  }
  await q("UPDATE employees SET status = 'on_leave' WHERE id = $1", [empId.Chebet]);

  // Attendance (Jan 1 → yesterday), skipping weekends, holidays and approved leave
  const attendanceRows: [number, string, string, string][] = [];
  const pinned: Record<string, [string, string] | null> = {
    "2026-11-10": ["08:24", "17:00"],
    "2026-11-12": null,
    "2026-11-16": null,
    "2026-11-23": ["08:00", "17:01"],
    "2026-11-24": ["08:10", "17:00"],
    "2026-11-25": ["08:00", "17:00"],
    "2026-11-26": ["08:01", "17:03"],
    "2026-11-27": ["08:02", "17:00"],
  };
  for (const e of EMPLOYEES) {
    const id = empId[e.last];
    const from = e.joined > "2026-01-01" ? e.joined : "2026-01-01";
    const to = e.termination && e.termination < ATTENDANCE_END ? e.termination : ATTENDANCE_END;
    const onLeave = (d: string) => (leaveRanges[id] ?? []).some((l) => d >= l.start && d <= l.end);
    for (const day of workingDays(from, to, holidaySet)) {
      if (onLeave(day)) continue;
      if (e.last === "Mwangi" && day.startsWith("2026-11")) {
        if (day in pinned) {
          const p = pinned[day];
          if (p) attendanceRows.push([id, day, p[0], p[1]]);
        } else attendanceRows.push([id, day, toTime(475 + Math.floor(rand() * 10)), toTime(1020 + Math.floor(rand() * 8))]);
        continue;
      }
      const r = rand();
      if (r < 0.025) continue; // absent
      const late = r < 0.065;
      const early = !late && r < 0.09;
      attendanceRows.push([
        id,
        day,
        toTime(late ? 496 + Math.floor(rand() * 40) : 465 + Math.floor(rand() * 22)),
        toTime(early ? 900 + Math.floor(rand() * 90) : 1020 + Math.floor(rand() * 25)),
      ]);
    }
  }
  for (let i = 0; i < attendanceRows.length; i += 1000) {
    const chunk = attendanceRows.slice(i, i + 1000);
    await q(
      `INSERT INTO attendance_records (employee_id, work_date, check_in, check_out, notes)
       SELECT * , 'Illustrative demo data' FROM unnest($1::int[], $2::date[], $3::time[], $4::time[])`,
      [chunk.map((r) => r[0]), chunk.map((r) => r[1]), chunk.map((r) => r[2]), chunk.map((r) => r[3])],
    );
  }

  // Payroll Jan–Nov 2026: Jan–Oct paid, Nov processed and awaiting approval.
  const settingsFor = (period: string) =>
    [...STATUTORY].reverse().find((s) => s.effectiveFrom <= `${period}-01`)!;
  for (let m = 1; m <= 11; m++) {
    const period = `2026-${pad(m)}`;
    const { end } = periodBounds(period);
    const paid = m <= 10;
    const run = await q(
      `INSERT INTO payroll_runs (period, status, payment_date, created_by, processed_by, processed_at, approved_by, approved_at, paid_by, paid_at)
       VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        `${period}-01`,
        paid ? "paid" : "processed",
        `${period}-28`,
        userIdByLast.Otieno,
        `${period}-24T10:00:00+03:00`,
        paid ? userIdByLast.Kamau : null,
        paid ? `${period}-25T15:00:00+03:00` : null,
        paid ? userIdByLast.Otieno : null,
        paid ? `${period}-28T09:00:00+03:00` : null,
      ],
    );
    const runId = run.rows[0].id;
    if (m === 11) {
      await q(
        `INSERT INTO payroll_adjustments (run_id, employee_id, kind, name, amount, taxable, created_by)
         VALUES ($1, $2, 'earning', 'Overtime – weekend boarding duty', 6000, true, $3),
                ($1, $4, 'earning', 'Overtime – school trip', 4500, true, $3)`,
        [runId, empId.Nyambura, userIdByLast.Otieno, empId.Mutiso],
      );
    }
    for (const e of EMPLOYEES) {
      if (e.joined > end) continue;
      const id = empId[e.last];
      const earnings = Object.entries(e.items)
        .filter(([c]) => COMPONENTS.find((x) => x[0] === c)![2] === "earning")
        .map(([c, amount]) => ({ name: COMPONENTS.find((x) => x[0] === c)![1], amount }));
      const deductions = Object.entries(e.items)
        .filter(([c]) => COMPONENTS.find((x) => x[0] === c)![2] === "deduction")
        .map(([c, amount]) => ({ name: COMPONENTS.find((x) => x[0] === c)![1], amount }));
      const oneOffEarnings =
        m === 11 && e.last === "Nyambura"
          ? [{ name: "Overtime – weekend boarding duty", amount: 6000 }]
          : m === 11 && e.last === "Mutiso"
            ? [{ name: "Overtime – school trip", amount: 4500 }]
            : [];
      const result = computePeriodPay(
        period,
        {
          basicSalary: e.basic,
          dateJoined: e.joined,
          terminationDate: e.termination ?? null,
          earnings,
          oneOffEarnings,
          deductions,
          unpaidLeave: (leaveRanges[id] ?? []).filter((l) => !l.paid),
        },
        settingsFor(period),
        holidaySet,
      );
      if (!result) continue;
      const emp = (
        await q(
          `SELECT e.*, d.name AS dept, p.title AS pos FROM employees e LEFT JOIN departments d ON d.id = e.department_id
           LEFT JOIN positions p ON p.id = e.position_id WHERE e.id = $1`,
          [id],
        )
      ).rows[0];
      await q(
        `INSERT INTO payslips (run_id, employee_id, employee_name, employee_no, department, position, kra_pin, nssf_no, shif_no,
           payment_method, bank_name, bank_account, mpesa_phone, days_payable, days_in_period, basic_pay, gross_pay, taxable_pay,
           nssf_employee, nssf_employer, shif, housing_levy_employee, housing_levy_employer, paye_before_relief, personal_relief,
           paye, other_deductions, total_deductions, net_pay, lines)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)`,
        [
          runId, id, `${emp.first_name} ${emp.last_name}`, emp.employee_no, emp.dept, emp.pos, emp.kra_pin, emp.nssf_no,
          emp.shif_no, emp.payment_method, emp.bank_name, emp.bank_account, emp.mpesa_phone, result.daysPayable,
          result.daysInPeriod, result.basicPay, result.grossPay, result.taxablePay, result.nssfEmployee, result.nssfEmployer,
          result.shif, result.housingLevyEmployee, result.housingLevyEmployer, result.payeBeforeRelief, result.personalRelief,
          result.paye, result.otherDeductions, result.totalDeductions, result.netPay, JSON.stringify(result.lines),
        ],
      );
    }
  }

  // Employee requests
  const requests: [string, string, string, string, number | null, string, string | null, string][] = [
    ["Mwangi", "payroll", "Salary advance", "Request for a salary advance of KSh 20,000 to be recovered over two months.", 20000, "pending", null, "2026-11-26"],
    ["Mwangi", "profile", "Update of residential address", "I have moved to Kahawa Sukari, Nairobi.", null, "approved", "Address updated on your record.", "2026-11-20"],
    ["Mwangi", "document", "Employment confirmation letter", "Needed for a bank loan application.", null, "completed", "Letter issued — collect from HR office.", "2026-10-25"],
    ["Mwangi", "other", "Replacement laptop charger", "My staff laptop charger is faulty.", null, "rejected", "Please raise with the ICT office directly.", "2026-09-30"],
    ["Kiprop", "payroll", "Loan repayment schedule change", "Reduce staff loan deduction to KSh 3,000 per month.", 3000, "pending", null, "2026-12-02"],
    ["Mutua", "profile", "Change of bank account", "New account at Equity Bank, Juja branch.", null, "pending", null, "2026-12-04"],
    ["Omondi", "document", "Certificate of service", "For personal records.", null, "pending", null, "2026-12-07"],
  ];
  for (const [i, [last, category, subject, details, amount, status, response, date]] of requests.entries()) {
    await q(
      `INSERT INTO employee_requests (reference, employee_id, category, subject, details, amount, status, handled_by, handled_at, response, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        `REQ-${String(i + 1).padStart(4, "0")}`,
        empId[last],
        category,
        subject,
        details,
        amount,
        status,
        response ? userIdByLast.Wanjiru : null,
        response ? `${date}T15:00:00+03:00` : null,
        response,
        `${date}T09:00:00+03:00`,
      ],
    );
  }

  // Announcements & events
  const ann: [string, string, string, string, string | null, string | null][] = [
    ["December Holiday Schedule", "Please take note of the approved holiday dates for all staff. The school closes on 18 December and reopens on 5 January 2027.", "important", "2026-11-26T09:00:00+03:00", null, null],
    ["Staff Training – ICT in Education", "A compulsory staff training on ICT integration will be held on Saturday 12 December in the Main Hall.", "training", "2026-11-22T09:00:00+03:00", null, null],
    ["November Payroll Processing", "The November 2026 payroll will be processed on 24 November. Submit any changes to the Payroll Office before then.", "payroll", "2026-11-20T09:00:00+03:00", null, null],
    ["Leave Application Reminder", "Kindly submit your leave applications for the December break at least two weeks in advance.", "reminder", "2026-11-18T09:00:00+03:00", null, null],
    ["Workplace Safety & Security", "A quick reminder on workplace safety, access control and emergency procedures across all campuses.", "general", "2026-11-10T09:00:00+03:00", null, null],
    ["Staff Wellness Day", "Health screening, team activities and lunch for all staff.", "event", "2026-12-01T09:00:00+03:00", "2026-12-11T09:00:00+03:00", "School Grounds"],
    ["Closing Day & Staff Briefing", "End of term closing ceremony followed by a staff briefing.", "event", "2026-12-02T09:00:00+03:00", "2026-12-18T14:00:00+03:00", "Main Hall"],
    ["Term 1 Opening Staff Meeting", "Planning meeting for Term 1, 2027.", "event", "2026-12-03T09:00:00+03:00", "2027-01-04T10:00:00+03:00", "Main Hall"],
  ];
  for (const [title, body, category, published, eventAt, location] of ann)
    await q(
      `INSERT INTO announcements (title, body, category, event_at, location, published_by, published_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [title, body, category, eventAt, location, userIdByLast.Wanjiru, published],
    );

  await q(
    `INSERT INTO audit_log (user_id, action, entity, entity_id, details, created_at) VALUES
      ($1, 'seed', 'database', NULL, '{"note":"Demo data loaded"}', now()),
      ($2, 'payroll.process', 'payroll_run', '11', '{"period":"2026-11"}', '2026-11-24T10:00:00+03:00')`,
    [adminUser, userIdByLast.Otieno],
  );

  await q("COMMIT");
  await db.end();
  console.log(
    `Database "${database}" rebuilt: ${EMPLOYEES.length} employees, ${EMPLOYEES.length + 1} user accounts, ` +
      `${attendanceRows.length} attendance records, 11 payroll runs. Today is treated as ${TODAY}.`,
  );
}

main().catch((err) => {
  console.error("Database reset failed:", err);
  process.exit(1);
});
