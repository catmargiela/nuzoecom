"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { flushSync } from "react-dom";
import type { CartItem } from "@/lib/cart/cart-lines";
import { startCheckout } from "@/lib/checkout/actions";
import type { Discount } from "@/lib/checkout/totals";
import {
  parseShippingAddress,
  SHIPPING_COUNTRIES,
  type AddressErrors,
  type AddressField as FieldName,
  type ShippingAddress,
  type ShippingCountry,
} from "@/lib/checkout/address";
import type { AddressSuggestion } from "@/lib/checkout/address-search";
import { buttonClasses } from "../ui/button";
import { LockIcon } from "../ui/icons";
import { AddressAutocomplete } from "./address-autocomplete";
import { AddressField, INPUT_CLASS } from "./address-field";
import { fillFromSuggestion } from "./fill-address";
import { PhoneInput } from "./phone-input";

interface TextField {
  readonly name: Exclude<FieldName, "country" | "line1">;
  readonly label: string;
  readonly autoComplete: string;
  readonly type?: "email" | "tel";
  readonly optional?: boolean;
  readonly wide?: boolean;
}

const CONTACT_FIELDS: readonly TextField[] = [
  { name: "email", label: "E-mail de votre compte (pour le reçu et le suivi)", autoComplete: "email", type: "email", wide: true },
  { name: "firstName", label: "Prénom", autoComplete: "given-name" },
  { name: "lastName", label: "Nom", autoComplete: "family-name" },
];

const ADDRESS_FIELDS: readonly TextField[] = [
  { name: "line2", label: "Appartement, bâtiment, étage", autoComplete: "address-line2", optional: true, wide: true },
  { name: "postalCode", label: "Code postal", autoComplete: "postal-code" },
  { name: "city", label: "Ville", autoComplete: "address-level2" },
];

/** Values the form starts with: the account e-mail, plus the saved address when there is one. */
export type CheckoutDefaults = Pick<ShippingAddress, "email"> & Partial<Omit<ShippingAddress, "email">>;

interface AddressFormProps {
  items: readonly CartItem[];
  defaults: CheckoutDefaults;
  /** The code and the total on screen: the server refuses to charge anything else. */
  shown: { readonly code: string | null; readonly totalCents: number };
  /** The server found the code changed, or gone. */
  onDiscountChange: (discount: Discount | null) => void;
}

/** Contact and delivery details, checked here then on the server before Stripe takes over. */
export function AddressForm({ items, defaults, shown, onDiscountChange }: AddressFormProps) {
  const [sending, startTransition] = useTransition();
  // Stays true until the payment page replaces this one.
  const [leaving, setLeaving] = useState(false);
  const pending = sending || leaving;
  const [errors, setErrors] = useState<AddressErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [country, setCountry] = useState<ShippingCountry>(defaults.country ?? "FR");
  const formRef = useRef<HTMLFormElement>(null);

  // Back from the payment page, the browser may show this page exactly as it was left.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent): void => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const onPickSuggestion = (suggestion: AddressSuggestion): void => {
    fillFromSuggestion(formRef.current, suggestion);
    setErrors((current) => ({ ...current, line1: undefined, postalCode: undefined, city: undefined }));
  };

  /** Shows the errors, then moves focus to the first field in error so keyboard and screen reader users land on it. */
  const showErrors = (next: AddressErrors, message: string | null): void => {
    flushSync(() => {
      setErrors(next);
      setFormError(message);
    });
    formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  };

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = parseShippingAddress(values);
    if (!parsed.ok) {
      showErrors(parsed.errors, "Vérifiez les champs signalés avant de continuer.");
      return;
    }
    setErrors({});
    setFormError(null);
    const lines = items.map(({ slug, colorId, quantity }) => ({ slug, colorId, quantity }));
    startTransition(async () => {
      try {
        const result = await startCheckout(lines, parsed.address, shown);
        if ("paymentUrl" in result) {
          setLeaving(true);
          window.location.assign(result.paymentUrl);
          return;
        }
        if (result.discount !== undefined) onDiscountChange(result.discount);
        showErrors(result.fieldErrors ?? {}, result.error);
      } catch (cause: unknown) {
        console.error("[checkout]", cause);
        setFormError("Le paiement n’a pas pu démarrer. Vérifiez votre connexion et réessayez.");
      }
    });
  };

  const renderField = (field: TextField) => (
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
        type={field.type ?? "text"}
        autoComplete={field.autoComplete}
        defaultValue={defaults[field.name]}
        // Orders and receipts always use the signed-in account's e-mail (enforced on the server).
        readOnly={field.name === "email"}
        required={!field.optional}
        maxLength={field.name === "email" ? 254 : 100}
        aria-invalid={errors[field.name] ? true : undefined}
        aria-describedby={`${field.name}-error`}
        className={INPUT_CLASS}
      />
    </AddressField>
  );

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-10">
      <fieldset className="min-w-0">
        <legend className="font-display text-[1.9rem] leading-none">Vos coordonnées</legend>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CONTACT_FIELDS.map(renderField)}
          <AddressField name="phone" label="Téléphone" error={errors.phone} className="sm:col-span-2">
            <PhoneInput
              defaultValue={defaults.phone}
              invalid={Boolean(errors.phone)}
              onEdit={() => setErrors((current) => (current.phone ? { ...current, phone: undefined } : current))}
            />
          </AddressField>
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="font-display text-[1.9rem] leading-none">Adresse de livraison</legend>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              defaultValue={defaults.line1}
              onPick={onPickSuggestion}
            />
          </AddressField>
          {ADDRESS_FIELDS.map(renderField)}
        </div>
      </fieldset>

      <div>
        <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary", "w-full")}>
          <LockIcon />
          {pending ? "Redirection vers le paiement…" : "Payer ma commande"}
        </button>
        <p role="alert" className="mt-3 text-center text-sm text-mauve-deep empty:hidden">
          {formError}
        </p>
        <p className="mt-3 text-center text-sm text-ink-soft">
          Vous vérifierez une dernière fois votre adresse sur la page de paiement sécurisée Stripe.
        </p>
      </div>
    </form>
  );
}
