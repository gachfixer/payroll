import "server-only";
import { pool } from "@/lib/db";
import type { HolidayEntry } from "./kenya";

export interface Holiday extends HolidayEntry {
  /** Status of the payroll run for this holiday's month, if one exists. */
  payroll_status: "draft" | "processed" | "approved" | "paid" | null;
}

export async function listHolidays(year: number): Promise<Holiday[]> {
  const { rows } = await pool.query<Holiday>(
    `SELECT h.holiday_date AS date, h.name, r.status AS payroll_status
       FROM holidays h
       LEFT JOIN payroll_runs r ON r.period = date_trunc('month', h.holiday_date)::date
      WHERE extract(year FROM h.holiday_date) = $1
      ORDER BY h.holiday_date`,
    [year],
  );
  return rows;
}

/** Years that have at least one holiday, newest first. */
export async function holidayYears(): Promise<number[]> {
  const { rows } = await pool.query<{ y: number }>(
    "SELECT DISTINCT extract(year FROM holiday_date)::int AS y FROM holidays ORDER BY y DESC",
  );
  return rows.map((r) => r.y);
}

export async function getHoliday(date: string) {
  const { rows } = await pool.query<HolidayEntry>("SELECT holiday_date AS date, name FROM holidays WHERE holiday_date = $1", [date]);
  return rows[0] ?? null;
}

/** Adds a holiday, or updates one (originalDate) — possibly moving it to a new date. False if the date is taken. */
export async function saveHoliday(originalDate: string | null, date: string, name: string): Promise<boolean> {
  if (originalDate) {
    const { rowCount } = await pool.query(
      `UPDATE holidays SET holiday_date = $2, name = $3
        WHERE holiday_date = $1 AND ($1 = $2 OR NOT EXISTS (SELECT 1 FROM holidays WHERE holiday_date = $2))`,
      [originalDate, date, name],
    );
    return rowCount === 1;
  }
  const { rowCount } = await pool.query("INSERT INTO holidays (holiday_date, name) VALUES ($1, $2) ON CONFLICT DO NOTHING", [date, name]);
  return rowCount === 1;
}

export async function deleteHoliday(date: string): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM holidays WHERE holiday_date = $1", [date]);
  return rowCount === 1;
}

/** Inserts the given holidays, skipping dates that already exist. Returns the dates actually added. */
export async function addHolidays(entries: HolidayEntry[]): Promise<string[]> {
  if (!entries.length) return [];
  const { rows } = await pool.query<{ d: string }>(
    `INSERT INTO holidays (holiday_date, name)
     SELECT * FROM unnest($1::date[], $2::text[]) ON CONFLICT DO NOTHING
     RETURNING holiday_date AS d`,
    [entries.map((e) => e.date), entries.map((e) => e.name)],
  );
  return rows.map((r) => r.d);
}

/** What a change on these dates affects: the payroll run status per month, and leave requests covering them. */
export async function holidayImpact(dates: string[]) {
  const [runs, leave] = await Promise.all([
    pool.query<{ period: string; status: string }>(
      `SELECT period, status FROM payroll_runs WHERE period = ANY(SELECT DISTINCT date_trunc('month', d)::date FROM unnest($1::date[]) d)`,
      [dates],
    ),
    pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM leave_requests
        WHERE status IN ('pending', 'approved') AND EXISTS (SELECT 1 FROM unnest($1::date[]) d WHERE d BETWEEN start_date AND end_date)`,
      [dates],
    ),
  ]);
  return { runs: runs.rows, leaveRequests: leave.rows[0].n };
}
