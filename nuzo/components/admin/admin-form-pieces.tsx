import type { ReactNode } from "react";

export const ADMIN_INPUT = 
  // 16px on phones: below that, iOS zooms into the field.
  "min-h-9 w-full rounded-lg border border-[#8a8a8a] bg-white px-3 py-1.5 text-base text-ink placeholder:text-[#616161] hover:border-[#616161] focus:border-[#005bd3] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#005bd3] sm:text-sm";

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
    <p role="status" className={`rounded-lg px-3 py-2 font-medium empty:hidden ${error ? "bg-[#fedad9] text-[#8e1f0b]" : "bg-[#cdfee1] text-[#014b40]"}`}>
      {error ?? (done ? doneText : "")}
    </p>
  );
}
