"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { saveAdminNoteAction, type AdminFormState } from "@/lib/admin/actions";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { buttonClasses } from "../ui/button";
import { ADMIN_INPUT, AdminField, FormFeedback } from "./admin-form-pieces";

const INITIAL: AdminFormState = { error: null, done: false };

interface AdminNoteFormProps {
  orderId: string;
  note: string | null;
}

/** Private note on an order (supplier reference, customer call, packing detail…). */
export function AdminNoteForm({ orderId, note }: AdminNoteFormProps) {
  const [state, action, pending] = useActionState(saveAdminNoteAction, INITIAL);
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-32 animate-pulse rounded-[4px] bg-shell/60" />;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <AdminField label="Note interne (jamais visible par le client)">
        <textarea name="note" defaultValue={note ?? ""} maxLength={2000} rows={3} placeholder="Réf. fournisseur, appel client, détail d’emballage…" className={ADMIN_INPUT} />
      </AdminField>
      <FormFeedback error={state.error} done={state.done} doneText="Note enregistrée." />
      <button type="submit" disabled={pending} className={buttonClasses("outline", "py-2.5")}>
        {pending ? "Enregistrement…" : "Enregistrer la note"}
      </button>
    </form>
  );
}
