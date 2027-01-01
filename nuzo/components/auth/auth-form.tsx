"use client";

import { startTransition, useActionState, useEffect, useId, useLayoutEffect, useRef, type FormEvent, type ReactNode } from "react";
import { INPUT_CLASS } from "@/components/checkout/address-field";
import { buttonClasses } from "@/components/ui/button";
import type { AuthFormState } from "@/lib/auth/password-actions";
import { guarded } from "@/lib/forms/guarded";

const INITIAL: AuthFormState = { error: null, done: null };

interface SubmitProps {
  label: string;
  pendingLabel: string;
  pending: boolean;
}

function Submit({ label, pendingLabel, pending }: SubmitProps) {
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
  // Not the name: a page kept hidden by the router may hold the same field.
  const id = useId();
  return (
    <div className="text-left">
      <label htmlFor={id} className="text-[0.95rem] text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required
        autoComplete={autoComplete}
        maxLength={type === "email" ? 254 : 200}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={INPUT_CLASS}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-soft">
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
  const [state, formAction, pending] = useActionState(guarded(action), INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  // The router keeps the page hidden after signing in, fields included: not the passwords.
  useLayoutEffect(() => {
    const form = formRef.current;
    return () => form?.querySelectorAll<HTMLInputElement>("input[type=password]").forEach((input) => { input.value = ""; });
  }, []);

  // Back from the back office, the browser may show this page as it was left, still signing in.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent): void => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // Submitted by hand once hydrated: React resets a form after its action, which would wipe
  // the e-mail when the password is refused. The action stays for before.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };

  if (state.done) {
    return (
      <p role="status" className="mt-6 w-full rounded-[3px] bg-blush px-4 py-4 text-left text-ink">
        {state.done}
      </p>
    );
  }
  return (
    <form ref={formRef} action={formAction} onSubmit={submit} className="mt-6 w-full space-y-4">
      {state.error ? (
        <p role="alert" className="rounded-[3px] bg-blush px-4 py-3 text-left text-mauve-deep">
          {state.error}
        </p>
      ) : null}
      {children}
      <Submit label={submitLabel} pendingLabel={pendingLabel} pending={pending} />
      {footer}
    </form>
  );
}
