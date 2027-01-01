"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { replySupportAction, type AdminFormState } from "@/lib/admin/actions";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { ADMIN_INPUT, AdminField, FormFeedback } from "./admin-form-pieces";
import { adminButton } from "./admin-ui";

const INITIAL: AdminFormState = { error: null, done: false };

interface ReplyFormProps {
  requestId: string;
}

export function ReplyForm({ requestId }: ReplyFormProps) {
  const [state, action, pending] = useActionState(replySupportAction, INITIAL);
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-32 animate-pulse rounded-[10px] bg-blush" />;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input type="hidden" name="id" value={requestId} />
      <AdminField label="Votre réponse">
        <textarea name="reply" required maxLength={4000} rows={4} className={ADMIN_INPUT} />
      </AdminField>
      <FormFeedback error={state.error} done={state.done} doneText="Réponse envoyée dans l’espace du client." />
      <button type="submit" disabled={pending} className={adminButton()}>
        {pending ? "Envoi…" : "Répondre"}
      </button>
    </form>
  );
}
