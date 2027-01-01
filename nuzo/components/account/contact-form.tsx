"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { sendContactAction, type ContactFormState } from "@/lib/account/support-actions";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { guarded } from "@/lib/forms/guarded";
import { INPUT_CLASS } from "../checkout/address-field";
import { buttonClasses } from "../ui/button";

const INITIAL_STATE: ContactFormState = { error: null, sent: false };

interface ContactFormProps {
  subjects: readonly string[];
  /** Order number when the customer came from an order page. */
  orderNumber?: number;
}

export function ContactForm({ subjects, orderNumber }: ContactFormProps) {
  const [state, action, pending] = useActionState(guarded(sendContactAction), INITIAL_STATE);
  const hydrated = useHydrated();
  const confirmationRef = useRef<HTMLParagraphElement>(null);

  // The form disappears once sent: move focus to the confirmation instead of losing it.
  useEffect(() => {
    if (state.sent) confirmationRef.current?.focus();
  }, [state.sent]);

  // Submitted by hand so that a refused message is not wiped by React's form reset.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    startTransition(async () => {
      await action(data);
    });
  };

  if (state.sent) {
    return (
      <p ref={confirmationRef} tabIndex={-1} role="status" className="rounded-[4px] bg-blush px-6 py-5 focus:outline-none">
        Merci, votre message est bien envoyé. Nous vous répondons ici, en général sous 48 heures ouvrées.
      </p>
    );
  }

  // Submitted through JavaScript only: before hydration a native submit would put the message in the URL.
  if (!hydrated) {
    return (
      <div role="status" className="h-80 animate-pulse rounded-[4px] bg-shell/60">
        <span className="sr-only">Chargement du formulaire…</span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          Sujet
          <select name="subject" required defaultValue={orderNumber ? subjects[0] : ""} className={INPUT_CLASS}>
            <option value="" disabled>
              Choisissez un sujet
            </option>
            {subjects.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          N° de commande <span className="text-ink-soft">(facultatif)</span>
          <input name="orderNumber" inputMode="numeric" defaultValue={orderNumber} maxLength={10} className={INPUT_CLASS} />
        </label>
      </div>
      <label className="block">
        Votre message
        <textarea name="message" required minLength={10} maxLength={2000} rows={6} className={INPUT_CLASS} />
      </label>
      <p role="alert" className="text-sm text-mauve-deep empty:hidden">
        {state.error}
      </p>
      <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary")}>
        {pending ? "Envoi…" : "Envoyer"}
      </button>
    </form>
  );
}
