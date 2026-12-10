# Eazy HR & Payroll

Multi-role HR and payroll system for a Kenyan organisation. Built with Next.js 16 (App Router), React 19, Tailwind CSS v4 and PostgreSQL.

## Deploying to a server

See [DEPLOY.md](DEPLOY.md) for the step-by-step Ubuntu guide (Nginx, HTTPS, systemd, backups).
For a real install use `npm run db:setup` (no demo data), never `db:reset`.

## Setup

1. Copy `.env.example` to `.env` and fill in the PostgreSQL credentials and `SEED_USER_PASSWORD` (`.env` is git-ignored).
   Wrap a value in double quotes if it contains `#`, or the rest is read as a comment.
2. `npm install`
3. `npm run db:reset` drops and rebuilds the `eazy_hr` schema and loads **illustrative demo data**. It erases all data.
   After changing `SEED_USER_PASSWORD`, run `npm run db:set-demo-password` to apply it to the demo accounts without erasing data.
4. `npm run dev`, then open http://localhost:3000/login.

Other scripts: `npm test` (payroll engine unit tests), `npm run lint`, `npm run build`.

## Demo accounts

Every demo account uses the password in `SEED_USER_PASSWORD`. In development, the login page lists the accounts.

| Role | Email | Sees |
|---|---|---|
| Organisation Administrator | admin@dunnmungai.test | Everything except processing payroll and editing salaries; users, audit log |
| HR Manager | grace.wanjiru@dunnmungai.test | Employees, organisation, attendance register, leave, requests, announcements |
| Payroll Officer | peter.otieno@dunnmungai.test | Salary structures, payroll runs, statutory settings, payroll requests, exports |
| Management (Principal) | samuel.kamau@dunnmungai.test | Approvals (team leave, payroll sign-off), team records, payroll and reports (read-only) |
| Employee | james.mwangi@dunnmungai.test | Self-service: profile, attendance, leave, payslips & P9, requests |

All staff accounts also get the self-service pages. Other employees sign in as `first.last@dunnmungai.test`.

## Controls

- Permissions live in `src/lib/auth/roles.ts`. Every page and Server Action checks them on the server (`requirePermission`), not just the menu.
- Payroll workflow: **draft → processed → approved → paid**.
  - The user who processed a run cannot approve it.
  - Employees see payslips only once their run is approved.
  - Paid runs are locked.
  - Changing an adjustment returns a processed run to draft.
- Department heads approve leave only for departments they head. Nobody approves their own leave or handles their own request.
- Sessions use httpOnly cookies holding random tokens; only a SHA-256 of each token is stored. Passwords are hashed with scrypt, and failed logins are throttled.
- Every change is written to `audit_log`. CSV exports neutralise spreadsheet formulas.

## Payroll calculation (`src/lib/payroll/calc.ts`)

Rates are effective-dated rows in `statutory_settings`, editable under **Payroll Settings**. The seeded values are:

- **PAYE** (monthly): 10% up to 24,000; 25% up to 32,333; 30% up to 500,000; 32.5% up to 800,000; 35% above. Personal relief is 2,400.
- **NSSF**: 6% employee plus 6% employer.
  - Tier I applies up to the lower earnings limit and Tier II up to the upper limit.
  - From Feb 2025 the limits are 8,000 / 72,000; from Feb 2026, 9,000 / 108,000.
- **SHIF**: 2.75% of gross, minimum 300.
- **Affordable Housing Levy**: 1.5% employee plus 1.5% employer.
- Taxable pay = gross − non-taxable earnings − NSSF − SHIF − Housing Levy.
- **Proration and other adjustments:**
  - Basic pay and recurring allowances are prorated by calendar days for joiners and leavers.
  - Unpaid leave is deducted per working day.
  - One-off adjustments (overtime, bonuses, recoveries) are not prorated.
  - The system warns when net pay falls below one third of gross.

**Verify these rates against current KRA, NSSF and SHA guidance before relying on the output.** They are configuration, not legal advice.

## Structure

| Path | Purpose |
|---|---|
| `src/app/(app)/` | Signed-in pages (shell with role-aware sidebar) |
| `src/app/print/` | Printable payslip and P9 (Print / Save as PDF) |
| `src/app/api/payroll/[id]/export` | CSV: register, bank/M-Pesa, PAYE, NSSF, SHIF, housing levy |
| `src/lib/payroll/` | Pure engine (`calc.ts`), period/proration (`period.ts`), DB access (`repository.ts`) |
| `src/lib/auth/` | Passwords, sessions, roles/permissions, department scoping, login actions |
| `src/lib/*/repository.ts` | PostgreSQL access per module (employees, leave, attendance, requests…) |
| `src/components/ui/` | Form controls, `ActionForm` (Server Action forms), tables, cards |
| `db/schema.sql`, `scripts/db-reset.ts` | Schema and demo seed |

## Attendance rules

- A working day is Monday–Friday, not a holiday, and on or after the employee's `date_joined`. Approved leave days are excluded.
- Public holidays are managed under **People → Public Holidays** (Admin and HR). "Add standard holidays" fills in Kenya's recurring holidays for any year, including Easter, and moves Sunday holidays to the next weekday; Eid al-Fitr and gazetted one-off days are added by hand. Changes do not alter approved or paid payslips.
- Absent means a past working day with no record. Late means a check-in after `work_start + late_grace_minutes`. Early exit means a check-out before `work_end`.
- Attendance rate = present days ÷ elapsed working days.
