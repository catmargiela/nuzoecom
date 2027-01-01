"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { saveAddressAction, type AddressFormState } from "@/lib/account/address-actions";
import { SHIPPING_COUNTRIES, isShippingCountry, type ShippingCountry } from "@/lib/checkout/address";
import type { AddressField as FieldName } from "@/lib/checkout/address";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { routes } from "@/lib/routes";
import { guarded } from "@/lib/forms/guarded";
import { AddressAutocomplete } from "../checkout/address-autocomplete";
import { AddressField, INPUT_CLASS } from "../checkout/address-field";
import { fillFromSuggestion } from "../checkout/fill-address";
import { PhoneInput } from "../checkout/phone-input";
import { buttonClasses } from "../ui/button";

export interface SavedAddressValues {
  readonly id?: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly line1: string;
  readonly line2: string;
  readonly postalCode: string;
  readonly city: string;
  readonly country: string;
  readonly isDefault: boolean;
}

type TextName = Exclude<FieldName, "email" | "country" | "line1" | "phone">;

const FIELDS: readonly { name: TextName; label: string; autoComplete: string; optional?: boolean; wide?: boolean }[] = [
  { name: "firstName", label: "Prénom", autoComplete: "given-name" },
  { name: "lastName", label: "Nom", autoComplete: "family-name" },
  { name: "line2", label: "Appartement, bâtiment, étage", autoComplete: "address-line2", optional: true, wide: true },
  { name: "postalCode", label: "Code postal", autoComplete: "postal-code" },
  { name: "city", label: "Ville", autoComplete: "address-level2" },
];

const INITIAL_STATE: AddressFormState = { error: null, fieldErrors: {} };

interface SavedAddressFormProps {
  /** Existing address to edit; omitted to add a new one. */
  initial?: SavedAddressValues;
}

/** Add or edit a delivery address of the account. Checked on the server with the checkout rules. */
export function SavedAddressForm({ initial }: SavedAddressFormProps) {
  const [state, action, pending] = useActionState(guarded(saveAddressAction), INITIAL_STATE);
  const [country, setCountry] = useState<ShippingCountry>(
    initial && isShippingCountry(initial.country) ? initial.country : "FR",
  );
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors;
  // The form submits through JavaScript only: before hydration a native submit would
  // put the address in the URL, so a placeholder is shown until the browser takes over.
  const hydrated = useHydrated();

  // After a refused save, bring keyboard and screen reader users to the first field in error.
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  }, [state]);

  // Submitted by hand rather than with <form action>: React resets a form after an
  // action, which would wipe what the customer typed when the server reports an error.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  if (!hydrated) {
    return (
      <div role="status" className="h-[34rem] animate-pulse rounded-[4px] bg-shell/60">
        <span className="sr-only">Chargement du formulaire…</span>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-6">
      {initial?.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <AddressField name="country" label="Pays" error={errors.country} className="sm:col-span-2">
          <select
            id="country"
            name="country"
            autoComplete="country"
            value={country}
            onChange={(event) => {
              const code = SHIPPING_COUNTRIES.find((c) => c.code === event.target.value)?.code;
              if (code) setCountry(code);
            }}
            aria-invalid={errors.country ? true : undefined}
            aria-describedby="country-error"
            className={INPUT_CLASS}
          >
            {SHIPPING_COUNTRIES.map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
        </AddressField>
        <AddressField name="line1" label="Adresse" error={errors.line1} className="sm:col-span-2">
          <AddressAutocomplete
            enabled={country === "FR"}
            invalid={Boolean(errors.line1)}
            defaultValue={initial?.line1}
            onPick={(suggestion) => fillFromSuggestion(formRef.current, suggestion)}
          />
        </AddressField>
        {FIELDS.map((field) => (
          <AddressField
            key={field.name}
            name={field.name}
            label={field.label}
            error={errors[field.name]}
            optional={field.optional}
            className={field.wide ? "sm:col-span-2" : ""}
          >
            <input
              id={field.name}
              name={field.name}
              type="text"
              autoComplete={field.autoComplete}
              defaultValue={initial?.[field.name]}
              required={!field.optional}
              maxLength={100}
              aria-invalid={errors[field.name] ? true : undefined}
              aria-describedby={`${field.name}-error`}
              className={INPUT_CLASS}
            />
          </AddressField>
        ))}
        <AddressField name="phone" label="Téléphone" error={errors.phone} className="sm:col-span-2">
          <PhoneInput defaultValue={initial?.phone} invalid={Boolean(errors.phone)} />
        </AddressField>
      </div>
      {initial?.isDefault ? null : (
        <label className="flex items-center gap-3">
          <input type="checkbox" name="makeDefault" className="size-4 accent-mauve" />
          Utiliser comme adresse par défaut
        </label>
      )}
      <p role="alert" className="text-sm text-mauve-deep empty:hidden">
        {state.error}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary")}>
          {pending ? "Enregistrement…" : "Enregistrer l’adresse"}
        </button>
        <Link href={routes.addresses} className={buttonClasses("outline")}>
          Annuler
        </Link>
      </div>
    </form>
  );
}
