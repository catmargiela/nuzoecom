"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { saveProductAction, type AdminFormState } from "@/lib/admin/actions";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { buttonClasses } from "../ui/button";
import { ADMIN_INPUT, AdminField, FormFeedback } from "./admin-form-pieces";

const INITIAL: AdminFormState = { error: null, done: false };

/** Current values, prices already in euros ("24,90") for the inputs. */
export interface ProductFormValues {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  highlights: string;
  price: string;
  compareAt: string;
  stock: string;
  hidden: boolean;
  isNew: boolean;
}

interface ProductFormProps {
  initial: ProductFormValues;
}

const CHECKBOX = "size-5 accent-mauve";

export function ProductForm({ initial }: ProductFormProps) {
  const [state, action, pending] = useActionState(saveProductAction, INITIAL);
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-[40rem] animate-pulse rounded-[4px] bg-shell/60" />;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <input type="hidden" name="slug" value={initial.slug} />
      {/* Stock as displayed: left untouched, a sale made meanwhile is not overwritten. */}
      <input type="hidden" name="stockSeen" value={initial.stock} />
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 font-display text-2xl">Prix et stock</legend>
        <AdminField label="Prix de vente (€)">
          <input name="price" defaultValue={initial.price} inputMode="decimal" required placeholder="24,90" className={ADMIN_INPUT} />
        </AdminField>
        <AdminField label="Prix barré (€, promo, facultatif)">
          <input name="compareAt" defaultValue={initial.compareAt} inputMode="decimal" placeholder="29,90" className={ADMIN_INPUT} />
        </AdminField>
        <AdminField label="Stock (vide = non suivi)">
          <input name="stock" defaultValue={initial.stock} inputMode="numeric" placeholder="ex. 25" className={ADMIN_INPUT} />
        </AdminField>
      </fieldset>
      <fieldset className="flex flex-wrap gap-6">
        <legend className="mb-2 font-display text-2xl">Affichage</legend>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="hidden" defaultChecked={initial.hidden} className={CHECKBOX} />
          Masquer de la boutique
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="isNew" defaultChecked={initial.isNew} className={CHECKBOX} />
          Marquer comme nouveauté
        </label>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 font-display text-2xl">Textes</legend>
        <AdminField label="Nom">
          <input name="name" defaultValue={initial.name} required maxLength={80} className={ADMIN_INPUT} />
        </AdminField>
        <AdminField label="Accroche">
          <input name="tagline" defaultValue={initial.tagline} maxLength={200} className={ADMIN_INPUT} />
        </AdminField>
        <AdminField label="Description">
          <textarea name="description" defaultValue={initial.description} maxLength={3000} rows={6} className={ADMIN_INPUT} />
        </AdminField>
        <AdminField label="Points forts (un par ligne)">
          <textarea name="highlights" defaultValue={initial.highlights} maxLength={2000} rows={5} className={ADMIN_INPUT} />
        </AdminField>
      </fieldset>
      <FormFeedback error={state.error} done={state.done} doneText="Produit enregistré : la boutique est à jour." />
      <button type="submit" disabled={pending} className={buttonClasses("primary")}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
