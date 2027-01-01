"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { findChoice, firstChoice } from "@/lib/catalog/availability";
import type { Choice, Product } from "@/lib/catalog/types";
import { PriceTag, StockNote } from "./price-tag";

interface ChoiceSelection {
  choice: Choice;
  pick: (choiceId: string) => void;
}

const ChoiceSelectionContext = createContext<ChoiceSelection | null>(null);

interface ChoiceSelectionProviderProps {
  product: Product;
  children: ReactNode;
}

/** Shares the picked version between the swatches, the photos and the price. */
export function ChoiceSelectionProvider({ product, children }: ChoiceSelectionProviderProps) {
  const [pickedId, pick] = useState<string>(() => firstChoice(product).id);
  // The picked version may have left the catalog since.
  const choice = findChoice(product, pickedId) ?? firstChoice(product);
  const value = useMemo(() => ({ choice, pick }), [choice]);
  return <ChoiceSelectionContext value={value}>{children}</ChoiceSelectionContext>;
}

export function useChoiceSelection(): ChoiceSelection {
  const selection = useContext(ChoiceSelectionContext);
  if (!selection) throw new Error("useChoiceSelection must be used inside a ChoiceSelectionProvider.");
  return selection;
}

/** Price and stock of the picked version. */
export function PickedPrice() {
  const { choice } = useChoiceSelection();
  return (
    <p aria-live="polite" className="mt-3 flex flex-wrap items-baseline gap-4 text-2xl">
      <PriceTag priceCents={choice.priceCents} compareAtCents={choice.compareAtCents} />
      <StockNote available={choice.available} left={choice.left} />
    </p>
  );
}
