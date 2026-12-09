import { KeyRound } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Card } from "@/components/ui/Card";
import { DetailList } from "@/components/ui/DetailList";
import { Field, Input } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { getCurrentUser } from "@/lib/auth/current";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { changePassword } from "./actions";

export const metadata = { title: "My Account" };

export default async function MyAccountPage() {
  const user = await getCurrentUser();
  return (
    <Page title="My Account" description="Your sign-in details and password.">
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <SectionTitle>Account</SectionTitle>
          <DetailList
            items={[
              ["Name", user.name],
              ["Sign-in email", user.email],
              ["Role", ROLE_LABELS[user.role]],
              ["Employee record", user.employeeId ? "Linked" : "Not linked (administrator account)"],
            ]}
          />
        </Card>
        <Card className="p-5">
          <SectionTitle>Change password</SectionTitle>
          <ActionForm action={changePassword} resetOnSuccess className="space-y-3">
            <Field label="Current password" htmlFor="current_password">
              <Input id="current_password" name="current_password" type="password" autoComplete="current-password" required />
            </Field>
            <Field label="New password" htmlFor="new_password" hint="At least 10 characters, with letters and numbers.">
              <Input id="new_password" name="new_password" type="password" autoComplete="new-password" required minLength={10} />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm_password">
              <Input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" required minLength={10} />
            </Field>
            <SubmitButton>
              <KeyRound className="size-4" aria-hidden /> Update password
            </SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </Page>
  );
}
