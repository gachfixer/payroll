// Re-applies SEED_USER_PASSWORD (.env) to every demo account (@dunnmungai.test) without
// touching any other data, and signs those accounts out. Use after changing the password.
//
//   npm run db:set-demo-password
import path from "node:path";
import pg from "pg";
import { hashPassword } from "../src/lib/auth/password.ts";

process.loadEnvFile(path.resolve(".env"));
const seedPassword = process.env.SEED_USER_PASSWORD;
if (!seedPassword) throw new Error("Set SEED_USER_PASSWORD in .env first.");

const client = new pg.Client({ database: process.env.PGDATABASE || "eazy_hr" });
await client.connect();
try {
  const hash = await hashPassword(seedPassword);
  await client.query("BEGIN");
  const updated = await client.query(
    `UPDATE users SET password_hash = $1 WHERE email LIKE '%@dunnmungai.test' RETURNING id`,
    [hash],
  );
  const ids = updated.rows.map((r) => r.id);
  await client.query(`DELETE FROM sessions WHERE user_id = ANY($1::int[])`, [ids]);
  await client.query("COMMIT");
  console.log(`Updated the password for ${ids.length} demo account(s).`);
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  await client.end();
}
