import type { ReactNode } from "react";

export const ADMIN_INPUT = "mt-1 w-full rounded-[3px] border border-line bg-ivory px-3 py-2 text-ink focus:border-mauve focus:outline-none focus-visible:ring-2 focus-visible:ring-mauve/40";

interface AdminFieldProps {
  label: string;
  children: ReactNode;
}

/** A labelled control of the back office (label wraps the control). */
export function AdminField({ label, children }: AdminFieldProps) {
  return (
    <label className="block text-[0.95rem]">
      {label}
      {children}
    </label>
  );
}

interface FormFeedbackProps {
  error: string | null;
  done: boolean;
  doneText: string;
}

export function FormFeedback({ error, done, doneText }: FormFeedbackProps) {
  return (
    <p role="status" className="text-sm text-mauve-deep empty:hidden">
      {error ?? (done ? doneText : "")}
    </p>
  );
}
