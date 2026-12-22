"use client";

import { useActionState } from "react";
import { resendEmailAction, type ResendState } from "@/lib/admin/email-actions";

interface ResendEmailButtonProps {
  id: string;
}

const INITIAL: ResendState = { message: null };

export function ResendEmailButton({ id }: ResendEmailButtonProps) {
  const [state, action, pending] = useActionState(resendEmailAction, INITIAL);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-mauve px-4 py-1 text-sm text-mauve-deep transition-colors hover:bg-mauve hover:text-ivory disabled:opacity-60"
      >
        {pending ? "Envoi…" : "Renvoyer"}
      </button>
      <p role="status" className="text-sm text-mauve-deep empty:hidden">{state.message ?? ""}</p>
    </form>
  );
}
