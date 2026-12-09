import { CalendarDays, MapPin, Megaphone } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Page } from "@/components/ui/Page";
import { TabLinks } from "@/components/ui/TabLinks";
import { listAnnouncements } from "@/lib/announcements/repository";
import { getCurrentUser } from "@/lib/auth/current";
import { getEmployee } from "@/lib/employees/repository";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata = { title: "Communication" };

const CATEGORY_TONE: Record<string, Tone> = {
  important: "red",
  training: "blue",
  payroll: "purple",
  reminder: "green",
  general: "slate",
  event: "sky",
};

export default async function CommunicationPage({ searchParams }: PageProps<"/communication">) {
  const user = await getCurrentUser();
  const { tab } = await searchParams;
  const departmentId = user.employeeId ? ((await getEmployee(user.employeeId))?.department_id ?? null) : null;
  const all = await listAnnouncements({ departmentId, all: user.employeeId === null });
  const showEvents = tab === "events";
  const items = showEvents
    ? all.filter((a) => a.category === "event").sort((a, b) => (a.event_at! < b.event_at! ? -1 : 1))
    : all.filter((a) => a.category !== "event");

  return (
    <Page title="Communication" description="Stay updated with organisational announcements, official notices and events.">
      <TabLinks
        label="Communication"
        tabs={[
          { href: "/communication", label: "Announcements", icon: Megaphone, active: !showEvents },
          { href: "/communication?tab=events", label: "Events", icon: CalendarDays, active: showEvents },
        ]}
      />
      <Card className="divide-y divide-slate-100 p-2 sm:p-3">
        {items.length === 0 ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          items.map((a) => (
            <article key={a.id} className="flex items-start gap-4 p-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand">
                {a.category === "event" ? <CalendarDays className="size-5" aria-hidden /> : <Megaphone className="size-5" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-ink">{a.title}</h2>
                  <Badge tone={CATEGORY_TONE[a.category]}>{a.category[0].toUpperCase() + a.category.slice(1)}</Badge>
                  {a.department && <Badge tone="slate">{a.department}</Badge>}
                </div>
                <p className="mt-1 text-[15px] text-slate-700">{a.body}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-muted">
                  {a.event_at && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3.5" aria-hidden /> {formatDateTime(a.event_at)}
                    </span>
                  )}
                  {a.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden /> {a.location}
                    </span>
                  )}
                  <span>
                    Published {formatDate(a.published_at)}
                    {a.publisher ? ` by ${a.publisher}` : ""}
                  </span>
                </p>
              </div>
            </article>
          ))
        )}
      </Card>
    </Page>
  );
}
