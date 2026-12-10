import Link from "next/link";
import { CalendarClock, CalendarHeart, CalendarOff, CalendarPlus, Lock, Sparkles } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { isWeekend, todayIso } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { kenyaHolidays } from "@/lib/holidays/kenya";
import { holidayYears, listHolidays, type Holiday } from "@/lib/holidays/repository";
import { addKenyaHolidaysAction, deleteHolidayAction, saveHolidayAction } from "./actions";

export const metadata = { title: "Public Holidays" };

const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });

export default async function HolidaysPage({ searchParams }: PageProps<"/holidays">) {
  await requirePermission("org.manage");
  const sp = await searchParams;
  const today = todayIso();
  const thisYear = Number(today.slice(0, 4));
  const requested = Number(sp.year);
  const year = Number.isInteger(requested) && requested >= 2000 && requested <= 2100 ? requested : thisYear;
  const editDate = typeof sp.edit === "string" ? sp.edit : null;

  const [holidays, stored] = await Promise.all([listHolidays(year), holidayYears()]);
  const years = [...new Set([...stored, thisYear, thisYear + 1, year])].sort((a, b) => a - b);
  const weekdayCount = holidays.filter((h) => !isWeekend(h.date)).length;
  const next = holidays.find((h) => h.date >= today) ?? (year === thisYear ? (await listHolidays(thisYear + 1))[0] : undefined);
  const existing = new Set(holidays.map((h) => h.date));
  const missing = kenyaHolidays(year).filter((h) => !existing.has(h.date));
  const editing = holidays.find((h) => h.date === editDate);
  const yearHref = (y: number) => `/holidays?year=${y}`;

  return (
    <Page
      title="Public Holidays"
      breadcrumb={[{ label: "Organisation", href: "/organisation" }, { label: "Public Holidays" }]}
      description="Holidays are not counted as working days in attendance, leave requests and payroll."
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={CalendarHeart} label={`Holidays in ${year}`} value={holidays.length} />
        <StatCard icon={CalendarOff} tone="teal" label="On working days" value={weekdayCount} sub="Mon–Fri, reduce working days" />
        <StatCard
          icon={CalendarClock}
          tone="purple"
          label="Next holiday"
          value={next ? formatDate(next.date) : "None listed"}
          sub={next?.name}
        />
        <StatCard
          icon={Sparkles}
          tone={missing.length ? "amber" : "green"}
          label="Standard holidays missing"
          value={missing.length}
          sub={missing.length ? "See the list on the right" : `${year} is complete`}
        />
      </div>

      <TabLinks label="Year" tabs={years.map((y) => ({ href: yearHref(y), label: String(y), active: y === year }))} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="h-fit p-5">
          <SectionTitle>{year} holidays</SectionTitle>
          {holidays.length === 0 ? (
            <EmptyState icon={CalendarHeart} title={`No holidays listed for ${year}`}>
              Use <strong>Add standard holidays</strong> to fill in Kenya&apos;s public holidays, or add them one by one.
            </EmptyState>
          ) : (
            <Table minWidth={560}>
              <THead>
                <Th>Date</Th>
                <Th>Holiday</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </THead>
              <TBody>
                {holidays.map((h) => (
                  <HolidayRow key={h.date} holiday={h} today={today} editHref={`${yearHref(year)}&edit=${h.date}#form`} />
                ))}
              </TBody>
            </Table>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="h-fit p-5" id="form">
            <SectionTitle
              action={editing && <Link href={yearHref(year)} scroll={false} className="text-sm font-semibold text-brand">Add new instead</Link>}
            >
              {editing ? `Edit ${editing.name}` : "Add holiday"}
            </SectionTitle>
            <ActionForm key={editing?.date ?? `new-${year}`} action={saveHolidayAction} resetOnSuccess={!editing} className="space-y-3">
              {editing && <input type="hidden" name="original_date" value={editing.date} />}
              <Field label="Date" htmlFor="h-date">
                <Input id="h-date" name="date" type="date" required defaultValue={editing?.date ?? ""} min="2000-01-01" max="2100-12-31" />
              </Field>
              <Field label="Holiday name" htmlFor="h-name" hint="For example: Idd-ul-Fitr, or a day gazetted by the government.">
                <Input id="h-name" name="name" required maxLength={100} defaultValue={editing?.name ?? ""} />
              </Field>
              <SubmitButton>
                <CalendarPlus className="size-4" aria-hidden /> {editing ? "Save holiday" : "Add holiday"}
              </SubmitButton>
            </ActionForm>
          </Card>

          <Card className="h-fit p-5">
            <SectionTitle>Add standard holidays</SectionTitle>
            <p className="text-sm text-slate-600">
              Kenya&apos;s recurring public holidays for {year}, including Good Friday and Easter Monday. A holiday that falls on a
              Sunday is moved to the next weekday. Eid al-Fitr depends on the moon, so add it by hand once it is gazetted.
            </p>
            {/* The form stays mounted after the last holiday is added, so its success message remains visible. */}
            <ActionForm key={year} action={addKenyaHolidaysAction} className="mt-3">
              <input type="hidden" name="year" value={year} />
              {missing.length === 0 ? (
                <p className="text-sm font-medium text-green-700">All standard holidays for {year} are listed.</p>
              ) : (
                <>
                  <ul className="mb-3 divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
                    {missing.map((h) => (
                      <li key={h.date} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="font-medium text-ink">{h.name}</span>
                        <span className="whitespace-nowrap tabular-nums text-slate-600">
                          {weekday(h.date).slice(0, 3)} {formatDate(h.date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <SubmitButton>
                    <Sparkles className="size-4" aria-hidden /> Add {missing.length} holiday{missing.length === 1 ? "" : "s"}
                  </SubmitButton>
                </>
              )}
            </ActionForm>
            <p className="mt-3 text-xs text-muted">Check the dates against the Kenya Gazette before running payroll.</p>
          </Card>
        </div>
      </div>
    </Page>
  );
}

function HolidayRow({ holiday: h, today, editHref }: { holiday: Holiday; today: string; editHref: string }) {
  const locked = h.payroll_status === "approved" || h.payroll_status === "paid";
  return (
    <tr>
      <Td className="whitespace-nowrap tabular-nums">
        <span className="font-medium text-ink">{formatDate(h.date)}</span>
        <span className="block text-xs text-muted">{weekday(h.date)}</span>
      </Td>
      <Td className="font-medium">{h.name}</Td>
      <Td>
        <span className="flex flex-wrap gap-1.5">
          {h.date === today ? <Badge tone="green">Today</Badge> : h.date < today ? <Badge>Past</Badge> : <Badge tone="blue">Upcoming</Badge>}
          {isWeekend(h.date) && <Badge tone="amber">Weekend</Badge>}
          {locked && (
            <span title="This month's payroll is approved; changing the holiday will not alter those payslips.">
              <Badge tone="purple">
                <Lock className="mr-1 inline size-3" aria-hidden />
                Payroll {h.payroll_status}
              </Badge>
            </span>
          )}
        </span>
      </Td>
      <Td>
        <span className="flex items-center justify-end gap-3">
          <Link href={editHref} scroll={false} className="text-sm font-semibold text-brand hover:underline">
            Edit
          </Link>
          <ActionForm action={deleteHolidayAction} quiet>
            <input type="hidden" name="date" value={h.date} />
            <ConfirmButton size="sm" confirmLabel="Delete">
              Delete
            </ConfirmButton>
          </ActionForm>
        </span>
      </Td>
    </tr>
  );
}
