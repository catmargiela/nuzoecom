"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { requestReturnAction, type ReturnFormState } from "@/lib/account/return-actions";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { RETURN_REASONS } from "@/lib/orders/returns";
import { guarded } from "@/lib/forms/guarded";
import { buttonClasses } from "../ui/button";

const INITIAL: ReturnFormState = { error: null, done: false };
const FIELD = "mt-1 w-full rounded-[3px] border border-line bg-ivory px-3 py-2.5 focus:border-mauve focus:outline-none focus-visible:ring-2 focus-visible:ring-mauve/40";

interface ReturnRequestFormProps {
  orderId: string;
  /** Last day to ask, already formatted for display. */
  deadline: string;
}

/** "Demander un retour" on a delivered order: opens a short form (reason + details). */
export function ReturnRequestForm({ orderId, deadline }: ReturnRequestFormProps) {
  const [state, action, pending] = useActionState(guarded(requestReturnAction), INITIAL);
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  if (!hydrated) return null;

  if (!open) {
    return (
      <div className="rounded-[6px] border border-line bg-ivory p-5 sm:p-6">
        <p>Un article ne vous convient pas ? Vous pouvez demander un retour jusqu’au {deadline}.</p>
        <button type="button" onClick={() => setOpen(true)} className={buttonClasses("outline", "mt-4")}>
          Demander un retour
        </button>
      </div>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[6px] border border-line bg-ivory p-5 sm:p-6">
      <h2 className="font-display text-2xl">Demander un retour</h2>
      <input type="hidden" name="id" value={orderId} />
      <label className="block">
        Motif
        <select name="reason" required defaultValue="" className={FIELD}>
          <option value="" disabled>Choisir…</option>
          {RETURN_REASONS.map((reason) => (
            <option key={reason} value={reason}>{reason}</option>
          ))}
        </select>
      </label>
      <label className="block">
        Précisions (facultatif)
        <textarea name="details" maxLength={500} rows={3} className={FIELD} />
      </label>
      <p role="status" className="text-mauve-deep empty:hidden">{state.error ?? ""}</p>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={buttonClasses("primary")}>
          {pending ? "Envoi…" : "Envoyer la demande"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={buttonClasses("outline")}>
          Annuler
        </button>
      </div>
      <p className="text-sm text-ink-soft">Nous revenons vers vous avec les instructions de retour.</p>
    </form>
  );
}
