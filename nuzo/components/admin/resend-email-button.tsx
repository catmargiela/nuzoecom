"use client";

import { useActionState } from "react";
import { resendEmailAction, type ResendState } from "@/lib/admin/email-actions";
import { adminButton } from "./admin-ui";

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
        className={adminButton("secondary")}
      >
        {pending ? "Envoi…" : "Renvoyer"}
      </button>
      <p role="status" className="text-ink-soft empty:hidden">{state.message ?? ""}</p>
    </form>
  );
}
