import { pool } from "@/lib/db";

// Liveness + database check for uptime monitors and the deploy script. Reveals no data.
export async function GET() {
  try {
    await pool.query("SELECT 1");
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "database unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
