import "server-only";
import { pool } from "@/lib/db";

export interface Option {
  id: number;
  name: string;
}

export async function getOrganisation() {
  const { rows } = await pool.query("SELECT * FROM organisation WHERE id = 1");
  return rows[0] as { name: string; kra_pin: string | null; nssf_employer_no: string | null; address: string | null; phone: string | null; email: string | null };
}

export async function listBranches() {
  const { rows } = await pool.query(
    `SELECT b.id, b.name, b.location, count(e.id) FILTER (WHERE e.status <> 'terminated')::int AS employees
       FROM branches b LEFT JOIN employees e ON e.branch_id = b.id GROUP BY b.id ORDER BY b.name`,
  );
  return rows as { id: number; name: string; location: string | null; employees: number }[];
}

export async function listDepartments() {
  const { rows } = await pool.query(
    `SELECT d.id, d.name, d.head_employee_id, h.first_name || ' ' || h.last_name AS head_name,
            count(e.id) FILTER (WHERE e.status <> 'terminated')::int AS employees
       FROM departments d
       LEFT JOIN employees h ON h.id = d.head_employee_id
       LEFT JOIN employees e ON e.department_id = d.id
      GROUP BY d.id, h.id ORDER BY d.name`,
  );
  return rows as { id: number; name: string; head_employee_id: number | null; head_name: string | null; employees: number }[];
}

export async function listPositions() {
  const { rows } = await pool.query(
    `SELECT p.id, p.title, p.grade, p.approved_count, p.department_id, d.name AS department,
            count(e.id) FILTER (WHERE e.status <> 'terminated')::int AS filled
       FROM positions p JOIN departments d ON d.id = p.department_id
       LEFT JOIN employees e ON e.position_id = p.id
      GROUP BY p.id, d.name ORDER BY d.name, p.title`,
  );
  return rows as {
    id: number;
    title: string;
    grade: string | null;
    approved_count: number;
    department_id: number;
    department: string;
    filled: number;
  }[];
}

export async function orgLookups() {
  const [branches, departments, positions] = await Promise.all([
    pool.query<Option>("SELECT id, name FROM branches ORDER BY name"),
    pool.query<Option>("SELECT id, name FROM departments ORDER BY name"),
    pool.query<Option & { department_id: number }>(
      "SELECT p.id, p.title || ' — ' || d.name AS name, p.department_id FROM positions p JOIN departments d ON d.id = p.department_id ORDER BY d.name, p.title",
    ),
  ]);
  return { branches: branches.rows, departments: departments.rows, positions: positions.rows };
}

export async function saveOrganisation(o: { name: string; kra_pin: string | null; nssf_employer_no: string | null; address: string | null; phone: string | null; email: string | null }) {
  await pool.query(
    "UPDATE organisation SET name=$1, kra_pin=$2, nssf_employer_no=$3, address=$4, phone=$5, email=$6 WHERE id = 1",
    [o.name, o.kra_pin, o.nssf_employer_no, o.address, o.phone, o.email],
  );
}

export async function saveBranch(id: number | null, name: string, location: string | null) {
  if (id) await pool.query("UPDATE branches SET name=$2, location=$3 WHERE id=$1", [id, name, location]);
  else await pool.query("INSERT INTO branches (name, location) VALUES ($1,$2)", [name, location]);
}

export async function saveDepartment(id: number | null, name: string, headEmployeeId: number | null) {
  if (id) await pool.query("UPDATE departments SET name=$2, head_employee_id=$3 WHERE id=$1", [id, name, headEmployeeId]);
  else await pool.query("INSERT INTO departments (name, head_employee_id) VALUES ($1,$2)", [name, headEmployeeId]);
}

export async function savePosition(id: number | null, title: string, departmentId: number, grade: string | null, approved: number) {
  if (id)
    await pool.query("UPDATE positions SET title=$2, department_id=$3, grade=$4, approved_count=$5 WHERE id=$1", [id, title, departmentId, grade, approved]);
  else await pool.query("INSERT INTO positions (title, department_id, grade, approved_count) VALUES ($1,$2,$3,$4)", [title, departmentId, grade, approved]);
}

/** Deletes a branch, department or position if nobody is assigned to it. Returns false if in use. */
export async function deleteOrgUnit(kind: "branch" | "department" | "position", id: number) {
  const col = { branch: "branch_id", department: "department_id", position: "position_id" }[kind];
  const table = { branch: "branches", department: "departments", position: "positions" }[kind];
  const used = await pool.query(`SELECT 1 FROM employees WHERE ${col} = $1 LIMIT 1`, [id]);
  if (used.rowCount) return false;
  await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
  return true;
}
