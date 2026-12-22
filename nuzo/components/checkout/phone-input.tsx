"use client";

import { useState } from "react";
import { composePhone, DIAL_CODES, dialCodeOf, flagOf, isDialCountry, splitPhone } from "@/lib/checkout/phone";
import { ChevronDownIcon } from "../ui/icons";

interface PhoneInputProps {
  /** Stored number used to prefill both parts (country and local number). */
  defaultValue?: string;
  invalid: boolean;
  /** Called when the number changes, e.g. to clear a stale error. */
  onEdit?: () => void;
}

/**
 * One field in the look of the other inputs: a compact flag and dialling code on the
 * left (a native select laid over it, so keyboard and screen readers work as usual),
 * the number on the right. Sent as one international number in the `phone` field.
 * The number input carries id "phone" so the field's label points at it.
 */
export function PhoneInput({ defaultValue, invalid, onEdit }: PhoneInputProps) {
  const initial = splitPhone(defaultValue);
  const [country, setCountry] = useState(initial.country);
  const [local, setLocal] = useState(initial.local);

  return (
    <div
      className={`mt-1.5 flex items-stretch rounded-[3px] border bg-ivory text-[1.05rem] text-ink transition-colors focus-within:border-mauve focus-within:ring-2 focus-within:ring-mauve/40 ${
        invalid ? "border-mauve-deep" : "border-line"
      }`}
    >
      <div className="relative flex shrink-0 items-center gap-1.5 border-r border-line pr-3 pl-4">
        <span aria-hidden="true">{flagOf(country)}</span>
        <span aria-hidden="true" className="tabular-nums">
          {dialCodeOf(country)}
        </span>
        <ChevronDownIcon aria-hidden="true" className="text-sm text-ink-soft" />
        <select
          aria-label="Indicatif du pays"
          value={country}
          onChange={(event) => {
            if (isDialCountry(event.target.value)) setCountry(event.target.value);
            onEdit?.();
          }}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {DIAL_CODES.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.name} ({entry.dial})
            </option>
          ))}
        </select>
      </div>
      <input
        id="phone"
        type="tel"
        autoComplete="tel-national"
        inputMode="tel"
        value={local}
        onChange={(event) => {
          setLocal(event.target.value);
          onEdit?.();
        }}
        required
        maxLength={30}
        aria-invalid={invalid ? true : undefined}
        aria-describedby="phone-error"
        className="min-w-0 flex-1 rounded-r-[3px] bg-transparent px-4 py-3 placeholder:text-ink-soft/60 focus:outline-none"
      />
      <input type="hidden" name="phone" value={composePhone(country, local)} />
    </div>
  );
}
