import { Megaphone, Send } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { ANNOUNCEMENT_CATEGORIES, listAnnouncements } from "@/lib/announcements/repository";
import { requirePermission } from "@/lib/auth/current";
import { formatDate, formatDateTime } from "@/lib/format";
import { listDepartments } from "@/lib/org/repository";
import { publishAnnouncement, removeAnnouncement } from "./actions";

export const metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  await requirePermission("announcements.manage");
  const [items, departments] = await Promise.all([listAnnouncements({ all: true }), listDepartments()]);
  return (
    <Page title="Announcements" description="Publish notices and events to all staff or to one department.">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card className="h-fit p-5">
          <SectionTitle>New announcement</SectionTitle>
          <ActionForm action={publishAnnouncement} resetOnSuccess className="space-y-3">
            <Field label="Title" htmlFor="title">
              <Input id="title" name="title" required maxLength={150} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category" htmlFor="category">
                <Select id="category" name="category" defaultValue="general">
                  {ANNOUNCEMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c[0].toUpperCase() + c.slice(1)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Audience" htmlFor="department_id">
                <Select id="department_id" name="department_id" defaultValue="">
                  <option value="">All staff</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Message" htmlFor="body">
              <Textarea id="body" name="body" required rows={4} maxLength={4000} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Event date & time" htmlFor="event_at" hint="Required for events (EAT).">
                <Input id="event_at" name="event_at" type="datetime-local" />
              </Field>
              <Field label="Location" htmlFor="location">
                <Input id="location" name="location" />
              </Field>
            </div>
            <SubmitButton>
              <Send className="size-4" aria-hidden /> Publish
            </SubmitButton>
          </ActionForm>
        </Card>
        <Card className="p-5">
          <SectionTitle>Published ({items.length})</SectionTitle>
          {items.length === 0 ? (
            <EmptyState icon={Megaphone} title="Nothing published yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((a) => (
                <li key={a.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {a.title}
                      <Badge tone="blue">{a.category}</Badge>
                      <Badge tone="slate">{a.department ?? "All staff"}</Badge>
                    </p>
                    <p className="mt-1 text-sm text-slate-700">{a.body}</p>
                    <p className="mt-1 text-xs text-muted">
                      {a.event_at && `${formatDateTime(a.event_at)}${a.location ? ` · ${a.location}` : ""} · `}
                      Published {formatDate(a.published_at)}
                      {a.publisher ? ` by ${a.publisher}` : ""}
                    </p>
                  </div>
                  <ActionForm action={removeAnnouncement} quiet>
                    <input type="hidden" name="id" value={a.id} />
                    <ConfirmButton size="sm" confirmLabel="Delete">
                      Delete
                    </ConfirmButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}
