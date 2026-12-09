import "server-only";
import { pool } from "@/lib/db";

export const ANNOUNCEMENT_CATEGORIES = ["general", "important", "training", "payroll", "reminder", "event"] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export interface Announcement {
  id: number;
  title: string;
  body: string;
  category: AnnouncementCategory;
  department_id: number | null;
  department: string | null;
  event_at: string | null;
  location: string | null;
  publisher: string | null;
  published_at: string;
}

/** Announcements visible to an employee in `departmentId` (null = see everything, e.g. admins/HR). */
export async function listAnnouncements(opts: { departmentId?: number | null; all?: boolean; limit?: number } = {}) {
  const params: unknown[] = [];
  let where = "";
  if (!opts.all) {
    params.push(opts.departmentId ?? null);
    where = "WHERE (a.department_id IS NULL OR a.department_id = $1)";
  }
  const { rows } = await pool.query(
    `SELECT a.*, d.name AS department, u.display_name AS publisher
       FROM announcements a
       LEFT JOIN departments d ON d.id = a.department_id
       LEFT JOIN users u ON u.id = a.published_by
      ${where}
      ORDER BY a.published_at DESC ${opts.limit ? `LIMIT ${Number(opts.limit)}` : ""}`,
    params,
  );
  return rows as Announcement[];
}

export async function upcomingEvents(departmentId: number | null, limit = 5) {
  const { rows } = await pool.query(
    `SELECT a.*, d.name AS department FROM announcements a LEFT JOIN departments d ON d.id = a.department_id
      WHERE a.category = 'event' AND a.event_at >= date_trunc('day', now())
        AND (a.department_id IS NULL OR a.department_id = $1 OR $2)
      ORDER BY a.event_at LIMIT $3`,
    [departmentId, departmentId === null, limit],
  );
  return rows as Announcement[];
}

export async function createAnnouncement(a: {
  title: string;
  body: string;
  category: AnnouncementCategory;
  departmentId: number | null;
  eventAt: string | null;
  location: string | null;
  userId: number;
}) {
  const { rows } = await pool.query(
    `INSERT INTO announcements (title, body, category, department_id, event_at, location, published_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [a.title, a.body, a.category, a.departmentId, a.eventAt, a.location, a.userId],
  );
  return rows[0].id as number;
}

export async function deleteAnnouncement(id: number) {
  await pool.query("DELETE FROM announcements WHERE id = $1", [id]);
}
