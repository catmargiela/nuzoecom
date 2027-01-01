"use client";

import type { Product } from "@/lib/catalog/types";
import { useChoiceSelection } from "./choice-selection";

const FOCUS = "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-mauve";
const SWATCH = `block size-9 rounded-full border border-ink/15 ring-offset-[3px] ring-offset-cream transition-shadow peer-checked:ring-1 peer-checked:ring-ink ${FOCUS}`;
const PILL = `block rounded-full border border-line px-4 py-1.5 transition-colors peer-checked:border-mauve peer-checked:bg-blush ${FOCUS}`;

interface ChoicePickerProps {
  product: Product;
}

/** Colour swatches, or names when the versions are not all told apart by a colour. Nothing for a single version. */
export function ChoicePicker({ product }: ChoicePickerProps) {
  const { choice: picked, pick } = useChoiceSelection();
  const { slug, choices, choiceLabel } = product;
  if (choices.every((choice) => choice.name === "")) return null;
  const colours = new Set(choices.flatMap((choice) => choice.hex ?? []));
  const isColour = colours.size === choices.length;

  return (
    <fieldset>
      <legend className="text-[0.98rem]">
        {choiceLabel} : <span className="text-ink-soft">{picked.name}</span>
      </legend>
      <div className="mt-3 flex flex-wrap gap-3">
        {choices.map((choice) => (
          <label key={choice.id} className="cursor-pointer">
            <input
              type="radio"
              name={`choice-${slug}`}
              value={choice.id}
              checked={choice.id === picked.id}
              onChange={() => pick(choice.id)}
              className="peer sr-only"
            />
            {isColour ? (
              <span aria-hidden="true" className={`${SWATCH} ${choice.available ? "" : "opacity-40"}`} style={{ backgroundColor: choice.hex ?? undefined }} />
            ) : (
              <span aria-hidden="true" className={`${PILL} ${choice.available ? "" : "border-dashed text-ink-soft line-through"}`}>{choice.name}</span>
            )}
            <span className="sr-only">
              {choice.name}
              {choice.available ? "" : ", rupture de stock"}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
