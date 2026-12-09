import { AppShell } from "@/components/layout/AppShell";
import { actionItems } from "@/lib/alerts";
import { getCurrentUser } from "@/lib/auth/current";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { todayIso } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { getOrganisation } from "@/lib/org/repository";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const [org, items] = await Promise.all([getOrganisation(), actionItems(user)]);
  return (
    <AppShell
      organisation={org.name}
      user={{
        name: user.name,
        initials: user.initials,
        email: user.email,
        role: user.role,
        roleLabel: ROLE_LABELS[user.role],
        hasEmployee: user.employeeId !== null,
      }}
      alerts={items.reduce((n, i) => n + i.count, 0)}
      today={formatDate(todayIso(), "long")}
    >
      {children}
    </AppShell>
  );
}
