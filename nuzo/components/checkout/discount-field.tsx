"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import type { CartItem } from "@/lib/cart/cart-lines";
import { reachesMinimum, type Discount } from "@/lib/checkout/totals";
import { applyDiscountAction } from "@/lib/discounts/actions";
import { formatPrice } from "@/lib/format";
import { buttonClasses } from "../ui/button";
import { INPUT_CLASS } from "./address-field";

interface CodeFormProps {
  items: readonly CartItem[];
  /** True when the form takes the place of a code just removed: the keyboard goes on from here. */
  takesFocus: boolean;
  onFound: (discount: Discount) => void;
}

function CodeForm({ items, takesFocus, onFound }: CodeFormProps) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("code");
    if (typeof code !== "string" || !code.trim()) {
      setError("Saisissez un code.");
      return;
    }
    setError(null);
    const lines = items.map(({ slug, colorId, quantity }) => ({ slug, colorId, quantity }));
    startTransition(async () => {
      try {
        const found = await applyDiscountAction(code, lines);
        if (found.ok) onFound(found.discount);
        else setError(found.error);
      } catch (cause: unknown) {
        console.error("[discount]", cause);
        setError("Le code n’a pas pu être vérifié. Vérifiez votre connexion et réessayez.");
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="text-[0.95rem]">Code promo</label>
      <div className="flex items-end gap-3">
        <input
          id={id}
          name="code"
          autoFocus={takesFocus}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-error`}
          className={`${INPUT_CLASS} min-w-0 uppercase`}
        />
        <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("outline", "shrink-0 px-5!")}>
          {pending ? "…" : "Appliquer"}
        </button>
      </div>
      <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-mauve-deep empty:hidden">{error}</p>
    </form>
  );
}

interface DiscountFieldProps {
  items: readonly CartItem[];
  subtotalCents: number;
  discount: Discount | null;
  /** False when the code saves nothing on this cart: it is then not sent with the order. */
  isUsed: boolean;
  onChange: (discount: Discount | null) => void;
}

/** The code field of the order recap, then the code in use with a way to take it off. */
export function DiscountField({ items, subtotalCents, discount, isUsed, onChange }: DiscountFieldProps) {
  const [removed, setRemoved] = useState(false);
  const change = (next: Discount | null): void => {
    setRemoved(next === null);
    onChange(next);
  };
  const reason = !discount || isUsed
    ? null
    : reachesMinimum(discount, subtotalCents)
      ? "La livraison est déjà offerte : ce code reste utilisable pour une autre commande."
      : `Ce code s’applique à partir de ${formatPrice(discount.minSubtotalCents ?? 0)} d’articles.`;

  return (
    <div className="border-t border-line py-4">
      {/* Always on the page, so that screen readers announce what appears in it. */}
      <p role="status" className="sr-only">{discount ? `Code ${discount.code} ajouté.` : ""}</p>
      {discount ? (
        <p className="flex items-baseline justify-between gap-4">
          <span className="wrap-anywhere">Code {discount.code}</span>
          <button type="button" autoFocus onClick={() => change(null)} className="shrink-0 text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
            Retirer<span className="sr-only"> le code {discount.code}</span>
          </button>
        </p>
      ) : (
        <CodeForm items={items} takesFocus={removed} onFound={change} />
      )}
      {reason ? <p className="mt-1 text-sm text-mauve-deep">{reason}</p> : null}
    </div>
  );
}
