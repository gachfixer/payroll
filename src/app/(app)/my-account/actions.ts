"use server";
import { formAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth/current";
import { hashPassword, passwordPolicyError, verifyPassword } from "@/lib/auth/password";
import { getPasswordHash, setPassword } from "@/lib/users/repository";
import { ValidationError } from "@/lib/validation";

export const changePassword = formAction(async (fd) => {
  const user = await getCurrentUser();
  const current = String(fd.get("current_password") ?? "");
  const next = String(fd.get("new_password") ?? "");
  const confirm = String(fd.get("confirm_password") ?? "");
  const hash = await getPasswordHash(user.id);
  if (!hash || !(await verifyPassword(current, hash))) throw new ValidationError("Your current password is incorrect.");
  const policy = passwordPolicyError(next);
  if (policy) throw new ValidationError(policy);
  if (next !== confirm) throw new ValidationError("The new passwords do not match.");
  if (next === current) throw new ValidationError("Choose a password you have not used here before.");
  await setPassword(user.id, await hashPassword(next));
  await audit(user.id, "auth.password_change", "user", user.id);
  return "Password changed.";
});
