import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ValidationError } from "./validation";

export type ActionState = {
  ok: boolean;
  message?: string;
  error?: string;
  /** Optional follow-up link shown with the success message. */
  link?: { href: string; label: string };
  at?: number;
} | null;

export interface ActionResult {
  message: string;
  link?: { href: string; label: string };
}

/**
 * Wraps a Server Action body for use with useActionState: validation and known
 * database errors become a friendly message; redirects and auth interrupts pass through.
 */
export function formAction(fn: (fd: FormData) => Promise<string | ActionResult | void>) {
  return async (_prev: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      const result = await fn(fd);
      if (result && typeof result === "object") return { ok: true, ...result, at: Date.now() };
      return { ok: true, message: result ?? "Saved.", at: Date.now() };
    } catch (err) {
      unstable_rethrow(err);
      if (err instanceof ValidationError) return { ok: false, error: err.message, at: Date.now() };
      const code = (err as { code?: string }).code;
      if (code === "23505") return { ok: false, error: "A record with these details already exists.", at: Date.now() };
      if (code === "23503") return { ok: false, error: "This record is still in use and cannot be changed that way.", at: Date.now() };
      console.error(err);
      return { ok: false, error: "Something went wrong. Please try again.", at: Date.now() };
    }
  };
}
