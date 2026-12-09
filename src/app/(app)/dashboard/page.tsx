import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  ClipboardList,
  FileText,
  FileUp,
  Hourglass,
  Megaphone,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge, Badge } from "@/components/ui/Badge";
import { SectionTitle } from "@/components/ui/Page";
import { actionItems } from "@/lib/alerts";
import { listAnnouncements, upcomingEvents } from "@/lib/announcements/repository";
import { formatRate } from "@/lib/attendance/classify";
import { getMonthAttendance, organisationAttendanceToday } from "@/lib/attendance/repository";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/current";
import { can, ROLE_LABELS } from "@/lib/auth/roles";
import { departmentScope } from "@/lib/auth/scope";
import { monthKeyOf, todayIso } from "@/lib/dates";
import { employeeStats, getEmployee, headcountByDepartment, workPolicy } from "@/lib/employees/repository";
import { formatDate, formatDateTime, money, periodLabel } from "@/lib/format";
import { leaveBalances, leaveCounts } from "@/lib/leave/repository";
import { employeePayslips, listRuns } from "@/lib/payroll/repository";
import { requestCounts } from "@/lib/requests/repository";
import { listAudit, userCountsByRole } from "@/lib/users/repository";

export const metadata = { title: "Dashboard" };

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Nairobi" }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const items = (await actionItems(user)).filter((i) => i.count > 0);
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[30px]">Dashboard</h1>
        <p className="mt-1 text-[15px] text-slate-600">Home / Dashboard</p>
        <p className="mt-3 text-xl font-semibold text-ink">
          {greeting()}, {user.name.split(" ")[0]}!
        </p>
        <p className="text-muted">Welcome to your {ROLE_LABELS[user.role]} workspace.</p>
      </div>

      {items.length > 0 && (
        <Card id="action-items" className="p-4 sm:p-5">
          <SectionTitle>Needs your attention</SectionTitle>
          <ul className="grid gap-2 sm:grid-cols-2">
            {items.map((i) => (
              <li key={i.label}>
                <Link href={i.href} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 hover:border-amber-300">
                  <AlertCircle className="size-5 shrink-0 text-amber-600" aria-hidden />
                  <span className="flex-1 text-[15px] font-medium text-ink">{i.label}</span>
                  <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-sm font-bold text-white">{i.count}</span>
                  <ChevronRight className="size-4 text-slate-500" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {user.employeeId !== null && <EmployeeSection user={user as CurrentUser & { employeeId: number }} />}
      {can(user.role, "employees.manage") && <HrSection />}
      {can(user.role, "payroll.process") && <PayrollSection />}
      {user.role === "manager" && <ManagerSection user={user} />}
      {can(user.role, "users.manage") && <AdminSection />}
      <CommunicationSection user={user} />
    </div>
  );
}

function QuickAction({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] font-semibold text-ink shadow-sm hover:border-brand/40 hover:bg-blue-50/50"
    >
      <Icon className="size-5 text-brand" aria-hidden />
      {label}
    </Link>
  );
}

async function EmployeeSection({ user }: { user: CurrentUser & { employeeId: number } }) {
  const today = todayIso();
  const record = (await getEmployee(user.employeeId))!;
  const [payslips, balances, month, requests] = await Promise.all([
    employeePayslips(user.employeeId),
    leaveBalances(user.employeeId, Number(today.slice(0, 4))),
    getMonthAttendance({ id: record.id, policy: workPolicy(record) }, monthKeyOf(today)),
    requestCounts({ employeeId: user.employeeId }),
  ]);
  const last = payslips[0];
  const annual = balances.find((b) => b.name === "Annual Leave");
  return (
    <section aria-labelledby="my-summary">
      <SectionTitle>
        <span id="my-summary">My summary</span>
      </SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Last net pay" value={last ? money(last.net_pay, { whole: true }) : "—"} sub={last ? periodLabel(last.period) : "No payslips yet"} href="/payslip-p9" />
        <StatCard icon={CalendarDays} tone="teal" label="Annual leave balance" value={annual ? `${annual.available} days` : "—"} sub={annual ? `${annual.taken} taken of ${annual.days_per_year}` : undefined} href="/my-leave" />
        <StatCard icon={CalendarCheck} tone="green" label="Attendance this month" value={formatRate(month.summary.attendanceRate)} sub={`${month.summary.presentDays} of ${month.summary.workingDays} working days`} href="/my-attendance" />
        <StatCard icon={ClipboardList} tone="amber" label="Open requests" value={requests.pending} sub={`${requests.total} in total`} href="/my-requests" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickAction href="/my-leave#apply" icon={CalendarPlus} label="Apply for Leave" />
        <QuickAction href="/payslip-p9" icon={FileText} label="View Payslip" />
        <QuickAction href="/payslip-p9?tab=p9" icon={FileUp} label="Download P9" />
        <QuickAction href="/my-requests#new" icon={ClipboardList} label="New Request" />
      </div>
    </section>
  );
}

async function HrSection() {
  const [stats, leave, requests, attendance, depts] = await Promise.all([
    employeeStats(),
    leaveCounts(),
    requestCounts(),
    organisationAttendanceToday(),
    headcountByDepartment(),
  ]);
  const max = Math.max(1, ...depts.map((d) => d.count));
  return (
    <section>
      <SectionTitle action={<QuickLinkRow links={[["/employees/new", "Add employee"], ["/attendance", "Attendance register"], ["/leave", "Leave management"]]} />}>
        Human resources
      </SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Employees" value={stats.total} sub={`${stats.active} active · ${stats.contract} on contract`} href="/employees" />
        <StatCard icon={UserCheck} tone="green" label="Clocked in today" value={attendance.isWorkingDay ? `${attendance.present}/${attendance.expected}` : "—"} sub={attendance.isWorkingDay ? `${attendance.late} late` : "Not a working day"} href="/attendance" />
        <StatCard icon={CalendarDays} tone="teal" label="On leave today" value={leave.on_leave_today} sub={`${leave.pending} requests pending`} href="/leave" />
        <StatCard icon={Hourglass} tone="amber" label="Contracts ending ≤ 90 days" value={stats.contracts_expiring} sub={`${requests.pending} employee requests pending`} href="/employees?type=contract" />
      </div>
      <Card className="mt-3 p-4 sm:p-5">
        <h3 className="font-bold text-ink">Headcount by department</h3>
        <ul className="mt-3 space-y-2">
          {depts.map((d) => (
            <li key={d.name} className="grid grid-cols-[minmax(0,10rem)_1fr_2rem] items-center gap-3 text-sm">
              <span className="truncate text-slate-700">{d.name}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-brand" style={{ width: `${(d.count / max) * 100}%` }} />
              </span>
              <span className="text-right font-semibold text-ink">{d.count}</span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

function QuickLinkRow({ links }: { links: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-brand hover:bg-blue-50">
          {label}
        </Link>
      ))}
    </div>
  );
}

async function PayrollSection() {
  const runs = await listRuns();
  const latest = runs[0];
  const lastPaid = runs.find((r) => r.status === "paid");
  return (
    <section>
      <SectionTitle action={<QuickLinkRow links={[["/payroll", "Payroll runs"], ["/payroll/salaries", "Salary structures"], ["/reports", "Reports"]]} />}>
        Payroll
      </SectionTitle>
      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="p-4 sm:p-5 lg:col-span-2">
          {latest ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-ink">Latest payroll · {periodLabel(latest.period)}</h3>
                <StatusBadge status={latest.status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ["Employees", String(latest.employees)],
                  ["Gross pay", money(latest.gross, { whole: true })],
                  ["Net pay", money(latest.net, { whole: true })],
                  ["PAYE", money(latest.paye, { whole: true })],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className="text-lg font-bold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/payroll/${latest.id}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                Open payroll <ChevronRight className="size-4" aria-hidden />
              </Link>
            </>
          ) : (
            <p className="text-muted">No payroll runs yet. Create the first one from Payroll Runs.</p>
          )}
        </Card>
        <StatCard icon={Wallet} tone="green" label="Last paid payroll" value={lastPaid ? money(lastPaid.net, { whole: true }) : "—"} sub={lastPaid ? `${periodLabel(lastPaid.period)} · ${lastPaid.employees} employees` : undefined} href={lastPaid ? `/payroll/${lastPaid.id}` : "/payroll"} />
      </div>
    </section>
  );
}

async function ManagerSection({ user }: { user: CurrentUser }) {
  const scope = departmentScope(user) ?? [];
  const [stats, attendance, runs] = await Promise.all([
    employeeStats(scope),
    organisationAttendanceToday(scope),
    listRuns(),
  ]);
  const awaiting = runs.filter((r) => r.status === "processed");
  return (
    <section>
      <SectionTitle action={<QuickLinkRow links={[["/approvals", "Approvals"], ["/reports", "Reports"], ["/employees", "My team"]]} />}>
        Management overview
      </SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="People in my departments" value={stats.total} sub={`${stats.on_leave} on leave`} href="/employees" />
        <StatCard icon={UserCheck} tone="green" label="Clocked in today" value={attendance.isWorkingDay ? `${attendance.present}/${attendance.expected}` : "—"} sub={attendance.isWorkingDay ? `${attendance.late} late` : "Not a working day"} />
        <StatCard icon={Wallet} tone="amber" label="Payrolls awaiting approval" value={awaiting.length} sub={awaiting[0] ? periodLabel(awaiting[0].period) : "Nothing pending"} href="/approvals" />
        <StatCard icon={FileText} tone="purple" label="Latest payroll cost" value={runs[0] ? money(runs[0].employer_cost, { whole: true }) : "—"} sub={runs[0] ? `${periodLabel(runs[0].period)} employer cost` : undefined} href="/reports" />
      </div>
    </section>
  );
}

async function AdminSection() {
  const [roles, audit] = await Promise.all([userCountsByRole(), listAudit(6)]);
  return (
    <section>
      <SectionTitle action={<QuickLinkRow links={[["/users", "Users & roles"], ["/audit-log", "Audit log"], ["/organisation", "Organisation"]]} />}>
        Administration
      </SectionTitle>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-bold text-ink">
            <ShieldCheck className="size-5 text-brand" aria-hidden /> User accounts by role
          </h3>
          <ul className="mt-3 divide-y divide-slate-100">
            {roles.map((r) => (
              <li key={r.role} className="flex justify-between py-2 text-[15px]">
                <span className="text-slate-700">{ROLE_LABELS[r.role]}</span>
                <span className="font-semibold text-ink">
                  {r.active} active{r.total > r.active ? ` · ${r.total - r.active} inactive` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-bold text-ink">
            <UserPlus className="size-5 text-brand" aria-hidden /> Recent activity
          </h3>
          <ul className="mt-3 divide-y divide-slate-100">
            {audit.map((a) => (
              <li key={a.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="text-slate-700">
                  <span className="font-semibold text-ink">{a.user_name ?? "System"}</span> · {a.action}
                </span>
                <span className="shrink-0 text-muted">{formatDateTime(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}

async function CommunicationSection({ user }: { user: CurrentUser }) {
  const departmentId = user.employeeId ? ((await getEmployee(user.employeeId))?.department_id ?? null) : null;
  const all = user.employeeId === null;
  const [news, events] = await Promise.all([
    listAnnouncements({ departmentId, all, limit: 4 }),
    upcomingEvents(all ? null : departmentId, 3),
  ]);
  return (
    <section className="grid gap-3 lg:grid-cols-3">
      <Card className="p-4 sm:p-5 lg:col-span-2">
        <SectionTitle action={<Link href="/communication" className="text-sm font-semibold text-brand hover:underline">All announcements</Link>}>
          Recent announcements
        </SectionTitle>
        <ul className="divide-y divide-slate-100">
          {news.map((a) => (
            <li key={a.id} className="flex items-start gap-3 py-3">
              <Megaphone className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{a.title}</p>
                <p className="line-clamp-1 text-sm text-slate-600">{a.body}</p>
                <p className="text-xs text-muted">{formatDate(a.published_at)}</p>
              </div>
              <Badge tone={a.category === "important" ? "red" : a.category === "payroll" ? "purple" : "blue"}>{a.category}</Badge>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="p-4 sm:p-5">
        <SectionTitle>Upcoming events</SectionTitle>
        {events.length === 0 ? (
          <p className="text-sm text-muted">No upcoming events.</p>
        ) : (
          <ul className="space-y-3">
            {events.map((e) => {
              const d = new Date(e.event_at!);
              return (
                <li key={e.id} className="flex items-center gap-3">
                  <span className="grid w-12 shrink-0 place-items-center rounded-lg bg-blue-50 py-1 text-brand">
                    <span className="text-[11px] font-bold uppercase">{d.toLocaleDateString("en-GB", { month: "short", timeZone: "Africa/Nairobi" })}</span>
                    <span className="text-lg font-bold leading-none">{d.toLocaleDateString("en-GB", { day: "2-digit", timeZone: "Africa/Nairobi" })}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{e.title}</p>
                    <p className="text-xs text-muted">
                      {d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" })} · {e.location}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
