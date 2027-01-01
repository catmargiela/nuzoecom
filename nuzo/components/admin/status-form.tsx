"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { updateOrderStatusAction, type AdminFormState } from "@/lib/admin/actions";
import type { OrderStatus } from "@/lib/db/schema";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { STATUS_LABELS } from "@/lib/orders/status";
import { NEXT_STATUSES } from "@/lib/orders/transitions";
import { ADMIN_INPUT, AdminField, FormFeedback } from "./admin-form-pieces";
import { adminButton } from "./admin-ui";

const INITIAL: AdminFormState = { error: null, done: false };

interface StatusFormProps {
  orderId: string;
  current: OrderStatus;
  carrier: string | null;
  tracking: string | null;
}

/** Moves an order forward. Offers only the statuses allowed from the current one. */
export function StatusForm({ orderId, current, carrier, tracking }: StatusFormProps) {
  const [state, action, pending] = useActionState(updateOrderStatusAction, INITIAL);
  const options = NEXT_STATUSES[current];
  const [next, setNext] = useState<OrderStatus | "">(options[0] ?? "");
  const hydrated = useHydrated();

  if (options.length === 0) return <p className="text-ink-soft">Aucune étape suivante pour ce statut.</p>;
  if (!hydrated) return <div className="h-48 animate-pulse rounded-[10px] bg-blush" />;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (next === "cancelled" && !window.confirm("Annuler cette commande ? Le client sera prévenu.")) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <input type="hidden" name="id" value={orderId} />
      <input type="hidden" name="from" value={current} />
      <AdminField label="Nouveau statut">
        <select
          name="status"
          value={next}
          onChange={(event) => setNext(options.find((s) => s === event.target.value) ?? "")}
          className={ADMIN_INPUT}
        >
          {options.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </AdminField>
      {next === "shipped" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Transporteur">
            <input name="carrier" defaultValue={carrier ?? ""} maxLength={60} placeholder="Colissimo, Cainiao…" className={ADMIN_INPUT} />
          </AdminField>
          <AdminField label="Numéro de suivi (obligatoire)">
            <input name="tracking" defaultValue={tracking ?? ""} maxLength={100} required className={ADMIN_INPUT} />
          </AdminField>
        </div>
      ) : null}
      <AdminField label="Note pour le client (facultatif, visible dans son suivi)">
        <textarea name="note" maxLength={500} rows={2} className={ADMIN_INPUT} />
      </AdminField>
      <FormFeedback error={state.error} done={state.done} doneText="Statut mis à jour, le client est notifié." />
      <button type="submit" disabled={pending} className={adminButton(next === "cancelled" ? "critical" : "primary")}>
        {pending ? "Mise à jour…" : next === "" ? "Mettre à jour" : `Passer en « ${STATUS_LABELS[next]} »`}
      </button>
    </form>
  );
}
