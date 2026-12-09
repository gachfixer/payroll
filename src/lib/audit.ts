import "server-only";
import { pool } from "@/lib/db";

export async function audit(
  userId: number | null,
  action: string,
  entity: string,
  entityId?: string | number | null,
  details?: Record<string, unknown>,
) {
  await pool.query(
    "INSERT INTO audit_log (user_id, action, entity, entity_id, details) VALUES ($1, $2, $3, $4, $5)",
    [userId, action, entity, entityId == null ? null : String(entityId), details ? JSON.stringify(details) : null],
  );
}
