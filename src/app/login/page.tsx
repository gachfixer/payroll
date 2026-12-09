import { redirect } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { readSessionUserId } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

const DEMO_ACCOUNTS = [
  { role: "Organisation Administrator", email: "admin@dunnmungai.test" },
  { role: "HR Manager", email: "grace.wanjiru@dunnmungai.test" },
  { role: "Payroll Officer", email: "peter.otieno@dunnmungai.test" },
  { role: "Management (Principal)", email: "samuel.kamau@dunnmungai.test" },
  { role: "Employee", email: "james.mwangi@dunnmungai.test" },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await readSessionUserId()) redirect("/dashboard");
  const { next } = await searchParams;
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-navy via-[#1a3a66] to-sidebar p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-xl bg-white text-navy">
            <GraduationCap className="size-7" aria-hidden />
          </span>
          <div>
            <p className="text-2xl font-bold">Eazy HR &amp; Payroll</p>
            <p className="text-white/80">Dunn Mungai Group of Schools</p>
          </div>
        </div>
        <div>
          <h1 className="text-4xl font-bold leading-tight">People, attendance and payroll in one place.</h1>
          <p className="mt-4 max-w-md text-lg text-white/80">
            Process Kenyan payroll with PAYE, NSSF, SHIF and the Housing Levy, approve leave, and give every employee self-service
            access to payslips, P9s and requests.
          </p>
        </div>
        <p className="text-sm text-white/60">© {new Date().getFullYear()} Dunn Mungai Group of Schools</p>
      </section>

      <section className="flex items-center justify-center bg-surface p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="grid size-11 place-items-center rounded-xl bg-navy text-white">
              <GraduationCap className="size-6" aria-hidden />
            </span>
            <div>
              <p className="text-lg font-bold text-ink">Eazy HR &amp; Payroll</p>
              <p className="text-sm text-muted">Dunn Mungai Group of Schools</p>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-ink">Sign in</h2>
          <p className="mb-6 mt-1 text-muted">Use your work email and password.</p>
          <LoginForm
            next={typeof next === "string" ? next : undefined}
            demoAccounts={process.env.NODE_ENV !== "production" ? DEMO_ACCOUNTS : undefined}
          />
        </div>
      </section>
    </main>
  );
}
