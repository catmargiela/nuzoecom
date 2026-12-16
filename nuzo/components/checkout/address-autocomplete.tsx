"use client";

import { useId, useState, type KeyboardEvent } from "react";
import type { AddressSuggestion } from "@/lib/checkout/address-search";
import { useAddressSuggestions } from "@/lib/hooks/use-address-suggestions";
import { INPUT_CLASS } from "./address-field";

interface AddressAutocompleteProps {
  /** Suggestions are only searched for French addresses. */
  enabled: boolean;
  invalid: boolean;
  /** Street already known (editing a saved address, or prefilled checkout). */
  defaultValue?: string;
  /** Called with the chosen address, so the form can fill postal code and city. */
  onPick: (suggestion: AddressSuggestion) => void;
}

/** The "Adresse" input, with a list of matching addresses (ARIA combobox pattern). */
export function AddressAutocomplete({ enabled, invalid, defaultValue = "", onPick }: AddressAutocompleteProps) {
  const listId = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = useAddressSuggestions(value, enabled && open);
  const expanded = open && suggestions.length > 0;

  const pick = (suggestion: AddressSuggestion): void => {
    setValue(suggestion.street);
    setOpen(false);
    setActive(-1);
    onPick(suggestion);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (!expanded) return;
    const last = suggestions.length - 1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i >= last ? 0 : i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i <= 0 ? last : i - 1));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      pick(suggestions[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="relative">
      <input
        id="line1"
        name="line1"
        type="text"
        role="combobox"
        autoComplete="address-line1"
        required
        maxLength={100}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby="line1-error"
        placeholder={enabled ? "Commencez à taper, puis choisissez votre adresse" : undefined}
        className={INPUT_CLASS}
      />
      <p aria-live="polite" className="sr-only">
        {expanded ? `${suggestions.length} adresses proposées, utilisez les flèches pour choisir.` : ""}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label="Adresses proposées"
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-[3px] border border-line bg-ivory shadow-lg"
      >
        {suggestions.map((suggestion, index) => (
          <li
            key={suggestion.label}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            // mousedown, not click: it fires before the input's blur closes the list.
            onMouseDown={(event) => {
              event.preventDefault();
              pick(suggestion);
            }}
            onMouseEnter={() => setActive(index)}
            className="cursor-pointer px-4 py-2.5 text-[1rem] text-ink aria-selected:bg-blush"
          >
            {suggestion.street}
            <span className="text-ink-soft">
              {" "}
              · {suggestion.postalCode} {suggestion.city}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
