"use client";
import { useState, type ReactNode } from "react";
import { SubmitButton } from "./ActionForm";
import { buttonClass, type ButtonVariant } from "./form";

/** Two-step submit button for destructive or irreversible actions (no browser dialogs). */
export function ConfirmButton({
  children,
  confirmLabel = "Confirm",
  variant = "danger",
  size = "md",
}: {
  children: ReactNode;
  confirmLabel?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  const [armed, setArmed] = useState(false);
  if (!armed)
    return (
      <button type="button" onClick={() => setArmed(true)} className={buttonClass(variant === "danger" ? "secondary" : variant, size)}>
        {children}
      </button>
    );
  return (
    <span className="inline-flex items-center gap-2">
      <SubmitButton variant={variant} size={size}>
        {confirmLabel}
      </SubmitButton>
      <button type="button" onClick={() => setArmed(false)} className={buttonClass("secondary", size)}>
        Cancel
      </button>
    </span>
  );
}
