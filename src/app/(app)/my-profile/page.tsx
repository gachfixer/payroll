import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/form";
import { Page } from "@/components/ui/Page";
import { DetailList } from "@/components/ui/DetailList";
import { requireEmployee } from "@/lib/auth/current";
import { getEmployee } from "@/lib/employees/repository";
import { formatDate, initials } from "@/lib/format";

export const metadata = { title: "My Profile" };

const mask = (v: string | null) => (v && v.length > 4 ? `•••• ${v.slice(-4)}` : v);

export default async function MyProfilePage() {
  const user = await requireEmployee();
  const e = await getEmployee(user.employeeId);
  if (!e) notFound();
  return (
    <Page
      title="My Profile"
      description="Your personal, employment and payment details as held by HR."
      actions={
        <Link href="/my-requests?category=profile#new" className={buttonClass("primary")}>
          <Pencil className="size-4" aria-hidden /> Request an update
        </Link>
      }
    >
      <Card className="flex flex-wrap items-center gap-5 p-5">
        <span className="grid size-20 place-items-center rounded-full bg-navy text-2xl font-bold text-white">
          {initials(`${e.first_name} ${e.last_name}`)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold text-ink">
            {e.first_name} {e.last_name}
          </h2>
          <p className="text-slate-600">
            {e.position ?? "—"} · {e.department ?? "—"} · {e.branch ?? "—"}
          </p>
          <p className="mt-1 text-sm text-muted">Employee no. {e.employee_no}</p>
        </div>
        <StatusBadge status={e.status} />
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 text-lg font-bold text-ink">Personal details</h3>
          <DetailList
            items={[
              ["Email", e.email],
              ["Phone", e.phone],
              ["Gender", e.gender ? e.gender[0].toUpperCase() + e.gender.slice(1) : null],
              ["Date of birth", formatDate(e.date_of_birth)],
              ["National ID", mask(e.national_id)],
              ["Address", e.address],
              ["Next of kin", e.next_of_kin_name],
              ["Next of kin phone", e.next_of_kin_phone],
            ]}
          />
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 text-lg font-bold text-ink">Employment</h3>
          <DetailList
            items={[
              ["Position", e.position],
              ["Department", e.department],
              ["Branch", e.branch],
              ["Employment type", e.employment_type[0].toUpperCase() + e.employment_type.slice(1)],
              ["Date joined", formatDate(e.date_joined)],
              ["Contract end date", formatDate(e.contract_end_date)],
              ["Working hours", `${e.work_start.slice(0, 5)} – ${e.work_end.slice(0, 5)}`],
            ]}
          />
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 text-lg font-bold text-ink">Statutory numbers</h3>
          <DetailList items={[["KRA PIN", e.kra_pin], ["NSSF number", e.nssf_no], ["SHIF number", e.shif_no]]} />
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 text-lg font-bold text-ink">Payment details</h3>
          <DetailList
            items={[
              ["Payment method", e.payment_method === "mpesa" ? "M-Pesa" : e.payment_method[0].toUpperCase() + e.payment_method.slice(1)],
              ["Bank", e.bank_name],
              ["Bank branch", e.bank_branch],
              ["Account number", mask(e.bank_account)],
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
