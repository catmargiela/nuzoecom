import type { ReactNode } from "react";

export const ADMIN_INPUT = 
  // 16px on phones: below that, iOS zooms into the field.
  "min-h-10 w-full rounded-[4px] border border-rose bg-white px-3 py-1.5 text-base text-ink placeholder:text-ink-soft hover:border-mauve focus:border-mauve focus:outline-none focus-visible:ring-1 focus-visible:ring-mauve sm:text-sm";

interface AdminFieldProps {
  label: string;
  children: ReactNode;
}

/** A labelled control of the back office (label wraps the control). */
export function AdminField({ label, children }: AdminFieldProps) {
  return (
    <label className="block">
      <span className="mb-1 block">{label}</span>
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
    <p role="status" className={`rounded-[4px] px-3 py-2 empty:hidden ${error ? "bg-[#f3cdc9] text-[#8a2c26]" : "bg-[#e0e8d8] text-[#42532f]"}`}>
      {error ?? (done ? doneText : "")}
    </p>
  );
}
