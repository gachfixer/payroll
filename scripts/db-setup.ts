// Clean install for a real (production) database: creates the schema, loads reference data
// (Kenyan public holidays, leave types, pay components, statutory rates) and ONE admin account.
// No demo employees, payroll or other sample records.
//
//   npm run db:setup
//
// Needs in .env: the PG* connection settings, ADMIN_EMAIL and ADMIN_PASSWORD, and optionally ORG_NAME.
// Safe to re-run: it does nothing if the database already has the schema. Remove ADMIN_PASSWORD
// from .env once you have signed in, and change the password under My Account.
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { hashPassword, passwordPolicyError } from "../src/lib/auth/password.ts";
import { COMPONENTS, HOLIDAYS, LEAVE_TYPES, STATUTORY } from "./reference-data.ts";

process.loadEnvFile(path.resolve(".env"));

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;
const orgName = process.env.ORG_NAME?.trim() || "My Organisation";

if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) throw new Error("Set a valid ADMIN_EMAIL in .env.");
if (!adminPassword) throw new Error("Set ADMIN_PASSWORD in .env (wrap it in double quotes if it contains #).");
const policy = passwordPolicyError(adminPassword);
if (policy) throw new Error(`ADMIN_PASSWORD: ${policy}`);

const db = new pg.Client({ database: process.env.PGDATABASE || "eazy_hr" });
await db.connect();
try {
  const existing = await db.query("SELECT to_regclass('public.users') AS t");
  if (existing.rows[0].t) {
    console.log("The database already has the Eazy HR schema; nothing was changed.");
  } else {
    const q = (sql: string, params: unknown[] = []) => db.query(sql, params);
    await q("BEGIN");
    await q(await readFile(path.resolve("db/schema.sql"), "utf8"));
    await q("INSERT INTO organisation (name) VALUES ($1)", [orgName]);
    for (const [d, n] of HOLIDAYS) await q("INSERT INTO holidays VALUES ($1, $2)", [d, n]);
    for (const [name, days, paid] of LEAVE_TYPES)
      await q("INSERT INTO leave_types (name, days_per_year, is_paid) VALUES ($1, $2, $3)", [name, days, paid]);
    for (const [code, name, kind, taxable] of COMPONENTS)
      await q("INSERT INTO pay_components (code, name, kind, taxable) VALUES ($1, $2, $3, $4)", [code, name, kind, taxable]);
    for (const s of STATUTORY)
      await q(
        `INSERT INTO statutory_settings (effective_from, paye_bands, personal_relief, nssf_rate, nssf_lower_limit,
           nssf_upper_limit, shif_rate, shif_minimum, housing_levy_rate, deduct_shif_ahl_before_paye, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [s.effectiveFrom, JSON.stringify(s.payeBands), s.personalRelief, s.nssfRate, s.nssfLowerLimit, s.nssfUpperLimit,
          s.shifRate, s.shifMinimum, s.housingLevyRate, s.deductShifAhlBeforePaye, s.notes],
      );
    const admin = await q(
      `INSERT INTO users (email, password_hash, role, display_name) VALUES ($1, $2, 'admin', 'System Administrator') RETURNING id`,
      [adminEmail, await hashPassword(adminPassword)],
    );
    await q(`INSERT INTO audit_log (user_id, action, entity, details) VALUES ($1, 'setup', 'system', $2)`, [
      admin.rows[0].id,
      JSON.stringify({ note: "Database initialised by db:setup" }),
    ]);
    await q("COMMIT");
    console.log(`Database set up for "${orgName}". Sign in as ${adminEmail}, then remove ADMIN_PASSWORD from .env.`);
  }
} catch (err) {
  await db.query("ROLLBACK").catch(() => {});
  throw err;
} finally {
  await db.end();
}
