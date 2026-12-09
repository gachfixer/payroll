-- Eazy HR & Payroll — full schema.
-- Applied by `npm run db:reset` (drops and recreates everything, then loads demo data).
-- Money is stored as NUMERIC(14,2) in Kenya Shillings.

-- ───────────────────────── Organisation ─────────────────────────
CREATE TABLE organisation (
  id            INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name          TEXT NOT NULL,
  kra_pin       TEXT,
  nssf_employer_no TEXT,
  address       TEXT,
  phone         TEXT,
  email         TEXT
);

CREATE TABLE branches (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  location  TEXT
);

CREATE TABLE departments (
  id                SERIAL PRIMARY KEY,
  name              TEXT NOT NULL UNIQUE,
  head_employee_id  INTEGER -- FK added after employees
);

CREATE TABLE positions (
  id               SERIAL PRIMARY KEY,
  title            TEXT NOT NULL,
  department_id    INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  grade            TEXT,
  approved_count   INTEGER NOT NULL DEFAULT 1 CHECK (approved_count >= 0),
  UNIQUE (title, department_id)
);

-- ───────────────────────── Employees ─────────────────────────
CREATE TABLE employees (
  id                  SERIAL PRIMARY KEY,
  employee_no         TEXT NOT NULL UNIQUE,
  first_name          TEXT NOT NULL,
  last_name           TEXT NOT NULL,
  gender              TEXT CHECK (gender IN ('male', 'female', 'other')),
  date_of_birth       DATE,
  national_id         TEXT UNIQUE,
  kra_pin             TEXT UNIQUE,
  nssf_no             TEXT,
  shif_no             TEXT,
  email               TEXT UNIQUE,
  phone               TEXT,
  address             TEXT,
  next_of_kin_name    TEXT,
  next_of_kin_phone   TEXT,

  branch_id           INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  department_id       INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  position_id         INTEGER REFERENCES positions(id) ON DELETE SET NULL,
  employment_type     TEXT NOT NULL DEFAULT 'permanent'
                        CHECK (employment_type IN ('permanent', 'contract', 'casual', 'intern')),
  status              TEXT NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'on_leave', 'suspended', 'terminated')),
  date_joined         DATE NOT NULL,
  contract_end_date   DATE,
  termination_date    DATE,

  -- Pay
  basic_salary        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (basic_salary >= 0),
  payment_method      TEXT NOT NULL DEFAULT 'bank' CHECK (payment_method IN ('bank', 'mpesa', 'cash')),
  bank_name           TEXT,
  bank_branch         TEXT,
  bank_account        TEXT,
  mpesa_phone         TEXT,

  -- Working hours (attendance)
  work_start          TIME NOT NULL DEFAULT '08:00',
  work_end            TIME NOT NULL DEFAULT '17:00',
  late_grace_minutes  INTEGER NOT NULL DEFAULT 15 CHECK (late_grace_minutes >= 0),

  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX employees_department_idx ON employees (department_id);

ALTER TABLE departments
  ADD CONSTRAINT departments_head_fk FOREIGN KEY (head_employee_id) REFERENCES employees(id) ON DELETE SET NULL;

-- ───────────────────────── Users & sessions ─────────────────────────
CREATE TABLE users (
  id               SERIAL PRIMARY KEY,
  email            TEXT NOT NULL UNIQUE,
  password_hash    TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('admin', 'hr', 'payroll', 'manager', 'employee')),
  employee_id      INTEGER UNIQUE REFERENCES employees(id) ON DELETE SET NULL,
  display_name     TEXT NOT NULL,
  is_active        BOOLEAN NOT NULL DEFAULT true,
  last_login_at    TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash   TEXT PRIMARY KEY,           -- SHA-256 of the cookie token; the raw token is never stored
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at   TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE audit_log (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  entity      TEXT NOT NULL,
  entity_id   TEXT,
  details     JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);

-- ───────────────────────── Attendance ─────────────────────────
CREATE TABLE holidays (
  holiday_date  DATE PRIMARY KEY,
  name          TEXT NOT NULL
);

CREATE TABLE attendance_records (
  id           BIGSERIAL PRIMARY KEY,
  employee_id  INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date    DATE NOT NULL,
  check_in     TIME NOT NULL,
  check_out    TIME,
  source       TEXT NOT NULL DEFAULT 'biometric' CHECK (source IN ('biometric', 'manual', 'import')),
  notes        TEXT,
  recorded_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employee_id, work_date),
  CHECK (check_out IS NULL OR check_out > check_in)
);
CREATE INDEX attendance_date_idx ON attendance_records (work_date);

-- ───────────────────────── Leave ─────────────────────────
CREATE TABLE leave_types (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL UNIQUE,
  days_per_year   INTEGER NOT NULL CHECK (days_per_year >= 0),
  is_paid         BOOLEAN NOT NULL DEFAULT true,
  is_active       BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE leave_requests (
  id             SERIAL PRIMARY KEY,
  employee_id    INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type_id  INTEGER NOT NULL REFERENCES leave_types(id),
  start_date     DATE NOT NULL,
  end_date       DATE NOT NULL,
  days           NUMERIC(5,1) NOT NULL CHECK (days > 0),
  reason         TEXT,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at    TIMESTAMPTZ,
  review_note    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX leave_requests_employee_idx ON leave_requests (employee_id, start_date);

-- ───────────────────────── Payroll ─────────────────────────
-- Statutory rates, effective-dated so historical payrolls keep the rules of their period.
CREATE TABLE statutory_settings (
  id                     SERIAL PRIMARY KEY,
  effective_from         DATE NOT NULL UNIQUE,
  paye_bands             JSONB NOT NULL,          -- [{ "upTo": 24000, "rate": 0.10 }, ..., { "upTo": null, "rate": 0.35 }]
  personal_relief        NUMERIC(14,2) NOT NULL,
  nssf_rate              NUMERIC(6,4) NOT NULL,   -- employee rate; employer matches
  nssf_lower_limit       NUMERIC(14,2) NOT NULL,  -- Tier I ceiling
  nssf_upper_limit       NUMERIC(14,2) NOT NULL,  -- Tier II ceiling
  shif_rate              NUMERIC(6,4) NOT NULL,
  shif_minimum           NUMERIC(14,2) NOT NULL,
  housing_levy_rate      NUMERIC(6,4) NOT NULL,   -- employee; employer matches
  deduct_shif_ahl_before_paye BOOLEAN NOT NULL DEFAULT true,
  notes                  TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Recurring earnings and deductions (allowances, SACCO, loans …)
CREATE TABLE pay_components (
  id          SERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('earning', 'deduction')),
  taxable     BOOLEAN NOT NULL DEFAULT true,   -- earnings only
  is_active   BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE employee_pay_items (
  employee_id   INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  component_id  INTEGER NOT NULL REFERENCES pay_components(id) ON DELETE CASCADE,
  amount        NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  PRIMARY KEY (employee_id, component_id)
);

CREATE TABLE payroll_runs (
  id            SERIAL PRIMARY KEY,
  period        DATE NOT NULL UNIQUE CHECK (EXTRACT(DAY FROM period) = 1),   -- first day of the month
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processed', 'approved', 'paid')),
  payment_date  DATE,
  notes         TEXT,
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  processed_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  processed_at  TIMESTAMPTZ,
  approved_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_at   TIMESTAMPTZ,
  paid_by       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  paid_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One-off items for a single period: overtime, bonus, advance recovery …
CREATE TABLE payroll_adjustments (
  id            SERIAL PRIMARY KEY,
  run_id        INTEGER NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id   INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('earning', 'deduction')),
  name          TEXT NOT NULL,
  amount        NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  taxable       BOOLEAN NOT NULL DEFAULT true,
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payslips (
  id                    SERIAL PRIMARY KEY,
  run_id                INTEGER NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id           INTEGER NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
  -- Snapshot of employee details at processing time
  employee_name         TEXT NOT NULL,
  employee_no           TEXT NOT NULL,
  department            TEXT,
  position              TEXT,
  kra_pin               TEXT,
  nssf_no               TEXT,
  shif_no               TEXT,
  payment_method        TEXT,
  bank_name             TEXT,
  bank_account          TEXT,
  mpesa_phone           TEXT,
  days_payable          NUMERIC(5,2) NOT NULL,
  days_in_period        INTEGER NOT NULL,
  -- Amounts
  basic_pay             NUMERIC(14,2) NOT NULL,
  gross_pay             NUMERIC(14,2) NOT NULL,
  taxable_pay           NUMERIC(14,2) NOT NULL,
  nssf_employee         NUMERIC(14,2) NOT NULL,
  nssf_employer         NUMERIC(14,2) NOT NULL,
  shif                  NUMERIC(14,2) NOT NULL,
  housing_levy_employee NUMERIC(14,2) NOT NULL,
  housing_levy_employer NUMERIC(14,2) NOT NULL,
  paye_before_relief    NUMERIC(14,2) NOT NULL,
  personal_relief       NUMERIC(14,2) NOT NULL,
  paye                  NUMERIC(14,2) NOT NULL,
  other_deductions      NUMERIC(14,2) NOT NULL,
  total_deductions      NUMERIC(14,2) NOT NULL,
  net_pay               NUMERIC(14,2) NOT NULL,
  lines                 JSONB NOT NULL,    -- itemised earnings / deductions
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (run_id, employee_id)
);
CREATE INDEX payslips_employee_idx ON payslips (employee_id);

-- ───────────────────────── Requests & communication ─────────────────────────
CREATE TABLE employee_requests (
  id            SERIAL PRIMARY KEY,
  reference     TEXT NOT NULL UNIQUE,
  employee_id   INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  category      TEXT NOT NULL CHECK (category IN ('payroll', 'profile', 'document', 'other')),
  subject       TEXT NOT NULL,
  details       TEXT,
  amount        NUMERIC(14,2),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed', 'cancelled')),
  handled_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  handled_at    TIMESTAMPTZ,
  response      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE announcements (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  body           TEXT NOT NULL,
  category       TEXT NOT NULL CHECK (category IN ('general', 'important', 'training', 'payroll', 'reminder', 'event')),
  department_id  INTEGER REFERENCES departments(id) ON DELETE CASCADE,  -- NULL = everyone
  event_at       TIMESTAMPTZ,
  location       TEXT,
  published_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  published_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
