"use client";

import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import { saveProductAction, type AdminFormState } from "@/lib/admin/actions";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { ADMIN_INPUT, AdminField, FormFeedback } from "./admin-form-pieces";
import { adminButton, AdminCard } from "./admin-ui";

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

/** The browser asks before closing or reloading the tab while changes are not saved. */
function useLeaveWarning(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}

const CHECKBOX = "size-5 accent-mauve";

export function ProductForm({ initial }: ProductFormProps) {
  const [state, action, pending] = useActionState(saveProductAction, INITIAL);
  const hydrated = useHydrated();
  // Tied to the latest answer: a successful save clears it, an error keeps the changes unsaved.
  const [edit, setEdit] = useState({ state, dirty: false });
  const dirty = edit.state === state ? edit.dirty : state.error !== null;
  const markDirty = (value: boolean): void => setEdit({ state, dirty: value });
  useLeaveWarning(dirty);
  if (!hydrated) return <div className="h-[40rem] animate-pulse rounded-[20px] bg-ivory" />;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={submit} onChange={() => markDirty(true)} onReset={() => markDirty(false)} className="space-y-4">
      <input type="hidden" name="slug" value={initial.slug} />
      {/* Stock as displayed: left untouched, a sale made meanwhile is not overwritten. */}
      <input type="hidden" name="stockSeen" value={initial.stock} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <AdminCard title="Textes">
            <div className="space-y-4">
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
            </div>
          </AdminCard>
          <AdminCard title="Prix">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Prix de vente (€)">
                <input name="price" defaultValue={initial.price} inputMode="decimal" required placeholder="24,90" className={ADMIN_INPUT} />
              </AdminField>
              <AdminField label="Prix barré (€, promo, facultatif)">
                <input name="compareAt" defaultValue={initial.compareAt} inputMode="decimal" placeholder="29,90" className={ADMIN_INPUT} />
              </AdminField>
            </div>
          </AdminCard>
        </div>
        <div className="space-y-4">
          <AdminCard title="Affichage">
            <div className="space-y-3">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="hidden" defaultChecked={initial.hidden} className={CHECKBOX} />
                Masquer de la boutique
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="isNew" defaultChecked={initial.isNew} className={CHECKBOX} />
                Marquer comme nouveauté
              </label>
            </div>
          </AdminCard>
          <AdminCard title="Stock">
            <AdminField label="Quantité (vide = non suivi)">
              <input name="stock" defaultValue={initial.stock} inputMode="numeric" placeholder="ex. 25" className={ADMIN_INPUT} />
            </AdminField>
          </AdminCard>
        </div>
      </div>
      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-[14px] bg-ivory p-3 shadow-[0_14px_40px_-18px_rgba(90,50,54,0.55)] ring-1 ring-line">
        <div className="mr-auto">
          {dirty && !state.error ? (
            <p className="font-medium">Modifications non enregistrées</p>
          ) : (
            <FormFeedback error={state.error} done={state.done} doneText="Produit enregistré : la boutique est à jour." />
          )}
        </div>
        {dirty ? <button type="reset" disabled={pending} className={adminButton("secondary")}>Annuler</button> : null}
        <button type="submit" disabled={pending || !dirty} className={adminButton()}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
