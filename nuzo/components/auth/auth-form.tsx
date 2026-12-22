"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { INPUT_CLASS } from "@/components/checkout/address-field";
import { buttonClasses } from "@/components/ui/button";
import type { AuthFormState } from "@/lib/auth/password-actions";

const INITIAL: AuthFormState = { error: null, done: null };

interface SubmitProps {
  label: string;
  pendingLabel: string;
}

function Submit({ label, pendingLabel }: SubmitProps) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary", "w-full")}>
      {pending ? pendingLabel : label}
    </button>
  );
}

interface AuthFieldProps {
  name: string;
  label: string;
  type?: "email" | "password";
  autoComplete: string;
  hint?: string;
}

/** One labelled input of the sign-in and sign-up forms. */
export function AuthField({ name, label, type = "password", autoComplete, hint }: AuthFieldProps) {
  return (
    <div className="text-left">
      <label htmlFor={name} className="text-[0.95rem] text-ink">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required
        autoComplete={autoComplete}
        maxLength={type === "email" ? 254 : 200}
        aria-describedby={hint ? `${name}-hint` : undefined}
        className={INPUT_CLASS}
      />
      {hint ? (
        <p id={`${name}-hint`} className="mt-1 text-sm text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface AuthFormProps {
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  submitLabel: string;
  pendingLabel: string;
  /** Hidden inputs and AuthFields. */
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared shell of the account forms: fields, error message, then a confirmation once done. */
export function AuthForm({ action, submitLabel, pendingLabel, children, footer }: AuthFormProps) {
  const [state, formAction] = useActionState(action, INITIAL);
  if (state.done) {
    return (
      <p role="status" className="mt-8 w-full rounded-[3px] bg-blush px-4 py-4 text-left text-ink">
        {state.done}
      </p>
    );
  }
  return (
    <form action={formAction} className="mt-8 w-full space-y-4">
      {state.error ? (
        <p role="alert" className="rounded-[3px] bg-blush px-4 py-3 text-left text-mauve-deep">
          {state.error}
        </p>
      ) : null}
      {children}
      <Submit label={submitLabel} pendingLabel={pendingLabel} />
      {footer}
    </form>
  );
}
