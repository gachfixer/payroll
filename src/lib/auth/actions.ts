"use server";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { findUserForLogin, recordLogin } from "@/lib/users/repository";
import { verifyPassword } from "./password";
import { createSession, destroySession, readSessionUserId } from "./session";

export type LoginState = { error?: string; email?: string } | null;

// Simple in-memory throttle: 5 failed attempts per email per 15 minutes.
const failures = new Map<string, { count: number; until: number }>();

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const next = String(fd.get("next") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const f = failures.get(email);
  if (f && f.count >= 5 && f.until > Date.now())
    return { error: "Too many failed attempts. Try again in 15 minutes.", email };

  const user = await findUserForLogin(email);
  const ok = user && user.is_active && (await verifyPassword(password, user.password_hash));
  if (!ok || !user) {
    failures.set(email, { count: (f && f.until > Date.now() ? f.count : 0) + 1, until: Date.now() + 15 * 60_000 });
    return { error: user && !user.is_active ? "This account has been deactivated. Contact your administrator." : "Incorrect email or password.", email };
  }
  failures.delete(email);
  await createSession(user.id);
  await recordLogin(user.id);
  await audit(user.id, "auth.login", "user", user.id);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}

export async function logout() {
  const userId = await readSessionUserId();
  if (userId) await audit(userId, "auth.logout", "user", userId);
  await destroySession();
  redirect("/login");
}
