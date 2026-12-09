"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2, LogIn, XCircle } from "lucide-react";
import { login, type LoginState } from "@/lib/auth/actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white shadow-sm hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
    >
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <LogIn className="size-5" aria-hidden />}
      Sign in
    </button>
  );
}

export function LoginForm({ next, demoAccounts }: { next?: string; demoAccounts?: { email: string; role: string }[] }) {
  const [state, action] = useActionState<LoginState, FormData>(login, null);
  const [email, setEmail] = useState(state?.email ?? "");
  const [show, setShow] = useState(false);
  const input =
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-[15px] text-ink shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25";
  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Email address
          </label>
          <input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Password
          </label>
          <div className="relative">
            <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required className={`${input} pr-12`} />
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </div>
        {state?.error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        <Submit />
      </form>

      {demoAccounts && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-ink">Demo accounts (development only)</p>
          <p className="mt-0.5 text-xs text-muted">
            Choose an account to fill in its email. The password is the value of <code>SEED_USER_PASSWORD</code> in your <code>.env</code> file.
          </p>
          <ul className="mt-3 grid gap-1.5">
            {demoAccounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  onClick={() => setEmail(a.email)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm hover:border-brand/50 hover:bg-white ${
                    email === a.email ? "border-brand bg-white" : "border-slate-200"
                  }`}
                >
                  <span className="font-semibold text-ink">{a.role}</span>
                  <span className="truncate text-muted">{a.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
