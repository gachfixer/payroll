import "server-only";
import pg from "pg";

// Return DATE columns as "YYYY-MM-DD" strings instead of local-time Date objects,
// so calendar dates never shift with the server's time zone.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

const globalForPg = globalThis as unknown as { pgPool?: pg.Pool };

// Connection settings come from PGHOST / PGPORT / PGUSER / PGPASSWORD / PGDATABASE in .env.
export const pool =
  globalForPg.pgPool ?? new pg.Pool({ max: 5, idleTimeoutMillis: 30_000 });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;
