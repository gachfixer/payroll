"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { ActionState } from "@/lib/actions";
import { buttonClass, type ButtonVariant } from "./form";

type ServerAction = (prev: ActionState, fd: FormData) => Promise<ActionState>;

interface ActionFormProps {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  /** Clear the form after a successful submit. */
  resetOnSuccess?: boolean;
  /** Hide the success message (e.g. for inline buttons). */
  quiet?: boolean;
}

const PendingContext = createContext(false);

/**
 * A form bound to a Server Action, showing its error / success message.
 * Submits via a transition rather than the `action` prop so React does not
 * clear the user's input when the server rejects it.
 */
export function ActionForm({ action, children, className, resetOnSuccess, quiet }: ActionFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(e.currentTarget, submitter);
        startTransition(() => formAction(data));
      }}
    >
      <PendingContext value={pending}>
      {children}
      </PendingContext>
      {state?.error && (
        <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
        </p>
      )}
      {state?.ok && !quiet && state.message && (
        <p role="status" className="mt-3 flex items-start gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {state.message}
            {state.link && (
              <>
                {" "}
                <Link href={state.link.href} className="font-semibold underline">
                  {state.link.label}
                </Link>
              </>
            )}
          </span>
        </p>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  name,
  value,
  className = "",
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  name?: string;
  value?: string;
  className?: string;
}) {
  const status = useFormStatus();
  const pending = useContext(PendingContext) || status.pending;
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={`${buttonClass(variant, size)} ${className}`}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
