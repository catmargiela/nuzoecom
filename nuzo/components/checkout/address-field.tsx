import type { ReactNode } from "react";
import type { AddressField as FieldName } from "@/lib/checkout/address";

export const INPUT_CLASS =
  "mt-1.5 w-full rounded-[3px] border border-line bg-ivory px-4 py-3 text-[1.05rem] text-ink transition-colors placeholder:text-ink-soft/60 focus:border-mauve focus:outline-none focus-visible:ring-2 focus-visible:ring-mauve/40 aria-invalid:border-mauve-deep";

interface AddressFieldProps {
  name: FieldName;
  label: string;
  error?: string;
  optional?: boolean;
  className?: string;
  /** The control itself; it must use `id={name}` and `aria-describedby={`${name}-error`}`. */
  children: ReactNode;
}

/** Label, control and error message of one form field. */
export function AddressField({ name, label, error, optional = false, className = "", children }: AddressFieldProps) {
  return (
    <div className={className}>
      <label htmlFor={name} className="text-[0.95rem] text-ink">
        {label}
        {optional ? <span className="text-ink-soft"> (facultatif)</span> : null}
      </label>
      {children}
      <p id={`${name}-error`} className="mt-1 text-sm text-mauve-deep empty:hidden">
        {error}
      </p>
    </div>
  );
}
