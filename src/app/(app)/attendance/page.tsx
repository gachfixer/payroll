import Link from "next/link";
import { ChevronLeft, ChevronRight, Clock, UserCheck, UserX, Plane } from "lucide-react";
import { StatusBadge as DayBadge } from "@/components/attendance/status";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Card } from "@/components/ui/Card";
import { Field, Input, Select } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { getDailyRegister } from "@/lib/attendance/repository";
import { requirePermission } from "@/lib/auth/current";
import { formatClock, formatDayLong, formatDuration, todayIso } from "@/lib/dates";
import { saveAttendance } from "./actions";

export const metadata = { title: "Attendance Register" };

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export default async function AttendanceRegisterPage({ searchParams }: PageProps<"/attendance">) {
  await requirePermission("attendance.manage");
  const sp = await searchParams;
  const today = todayIso();
  const day = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date <= today ? sp.date : today;
  const filter = typeof sp.status === "string" ? sp.status : "";
  const rows = await getDailyRegister(day);
  const shown = filter ? rows.filter((r) => r.status === filter) : rows;
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const nav = "grid size-10 place-items-center rounded-full border border-slate-200 bg-white text-brand hover:bg-blue-50";

  return (
    <Page title="Attendance Register" description="Daily attendance for all staff. Record or correct check-in times.">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/attendance?date=${shift(day, -1)}`} className={nav} aria-label="Previous day">
          <ChevronLeft className="size-5" />
        </Link>
        <form className="flex items-center gap-2">
          <Input type="date" name="date" defaultValue={day} max={today} aria-label="Date" className="w-auto" />
          <button type="submit" className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">
            Go
          </button>
        </form>
        {day < today && (
          <Link href={`/attendance?date=${shift(day, 1)}`} className={nav} aria-label="Next day">
            <ChevronRight className="size-5" />
          </Link>
        )}
        <h2 className="text-lg font-bold text-ink">{formatDayLong(day)}</h2>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={UserCheck} tone="green" label="Present" value={count("present") + count("late") + count("early_exit")} href={`/attendance?date=${day}&status=present`} />
        <StatCard icon={Clock} tone="amber" label="Late" value={count("late")} href={`/attendance?date=${day}&status=late`} />
        <StatCard icon={UserX} tone="red" label="Absent" value={count("absent")} href={`/attendance?date=${day}&status=absent`} />
        <StatCard icon={Plane} tone="teal" label="On leave" value={count("leave")} href={`/attendance?date=${day}&status=leave`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-5">
          <SectionTitle action={filter && <Link href={`/attendance?date=${day}`} className="text-sm font-semibold text-brand">Show everyone</Link>}>
            Staff ({shown.length})
          </SectionTitle>
          <Table minWidth={760}>
            <THead>
              <Th>Employee</Th>
              <Th>Department</Th>
              <Th>Check in</Th>
              <Th>Check out</Th>
              <Th>Hours</Th>
              <Th>Status</Th>
              <Th>Source</Th>
            </THead>
            <TBody>
              {shown.map((r) => (
                <tr key={r.employeeId}>
                  <Td>
                    <p className="font-medium text-ink">{r.name}</p>
                    <p className="text-xs text-muted">{r.employeeNo}</p>
                  </Td>
                  <Td>{r.department ?? "—"}</Td>
                  <Td>{r.checkInMinutes !== null ? formatClock(r.checkInMinutes) : "—"}</Td>
                  <Td>{r.checkOutMinutes !== null ? formatClock(r.checkOutMinutes) : "—"}</Td>
                  <Td>{r.workedMinutes !== null ? formatDuration(r.workedMinutes) : "—"}</Td>
                  <Td>{r.status === "off" ? <span className="text-muted">{r.holidayName ?? "Weekend"}</span> : r.status === "none" ? <span className="text-muted">Not yet in</span> : <DayBadge status={r.status} />}</Td>
                  <Td className="capitalize text-muted">{r.source ?? "—"}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        </Card>
        <Card className="h-fit p-4 sm:p-5">
          <SectionTitle>Record / correct</SectionTitle>
          <ActionForm action={saveAttendance} resetOnSuccess className="space-y-3">
            <input type="hidden" name="date" value={day} />
            <Field label="Employee" htmlFor="employee_id">
              <Select id="employee_id" name="employee_id" required defaultValue="">
                <option value="" disabled>
                  Select employee
                </option>
                {rows.map((r) => (
                  <option key={r.employeeId} value={r.employeeId}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Check in" htmlFor="check_in">
                <Input id="check_in" name="check_in" type="time" required defaultValue="08:00" />
              </Field>
              <Field label="Check out" htmlFor="check_out">
                <Input id="check_out" name="check_out" type="time" />
              </Field>
            </div>
            <Field label="Note" htmlFor="notes">
              <Input id="notes" name="notes" placeholder="Reason for manual entry" />
            </Field>
            <SubmitButton>Save attendance</SubmitButton>
          </ActionForm>
          <p className="mt-3 text-xs text-muted">Saving replaces any existing record for that employee on {formatDayLong(day)}. Manual entries are logged in the audit trail.</p>
        </Card>
      </div>
    </Page>
  );
}
