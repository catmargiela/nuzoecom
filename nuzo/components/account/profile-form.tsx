"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { INPUT_CLASS } from "@/components/checkout/address-field";
import { buttonClasses } from "@/components/ui/button";
import { saveProfileAction, type ProfileFormState } from "@/lib/account/profile-actions";

const INITIAL: ProfileFormState = { error: null, fieldErrors: {}, saved: false };

export interface ProfileValues {
  readonly firstName: string;
  readonly lastName: string;
  readonly birthDate: string;
  readonly gender: string;
}

const GENDER_OPTIONS = [
  { value: "female", label: "Femme" },
  { value: "male", label: "Homme" },
  { value: "other", label: "Autre" },
] as const;

interface ProfileFieldProps {
  name: "firstName" | "lastName" | "birthDate";
  label: string;
  type: "text" | "date";
  autoComplete: string;
  defaultValue: string;
  error?: string;
}

function ProfileField({ name, label, type, autoComplete, defaultValue, error }: ProfileFieldProps) {
  return (
    <div>
      <label htmlFor={name} className="text-[0.95rem] text-ink">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        required
        maxLength={60}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${name}-error`}
        className={INPUT_CLASS}
      />
      <p id={`${name}-error`} className="mt-1 text-sm text-mauve-deep empty:hidden">
        {error}
      </p>
    </div>
  );
}

interface SubmitProps {
  welcome: boolean;
}

function Submit({ welcome }: SubmitProps) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary")}>
      {pending ? "Enregistrement…" : welcome ? "Continuer" : "Enregistrer"}
    </button>
  );
}

interface ProfileFormProps {
  values: ProfileValues;
  /** Right after sign-up: saving leads on to the account. */
  welcome: boolean;
}

export function ProfileForm({ values, welcome }: ProfileFormProps) {
  const [state, formAction] = useActionState(saveProfileAction, INITIAL);
  const errors = state.fieldErrors;
  return (
    <form action={formAction} className="max-w-xl space-y-6" noValidate>
      {welcome ? <input type="hidden" name="welcome" value="1" /> : null}
      {state.error ? (
        <p role="alert" className="rounded-[3px] bg-blush px-4 py-3 text-mauve-deep">{state.error}</p>
      ) : null}
      {state.saved ? (
        <p role="status" className="rounded-[3px] bg-blush px-4 py-3">Vos informations sont enregistrées.</p>
      ) : null}
      <div className="grid gap-6 sm:grid-cols-2">
        <ProfileField name="firstName" label="Prénom" type="text" autoComplete="given-name" defaultValue={values.firstName} error={errors.firstName} />
        <ProfileField name="lastName" label="Nom" type="text" autoComplete="family-name" defaultValue={values.lastName} error={errors.lastName} />
      </div>
      <ProfileField name="birthDate" label="Date de naissance" type="date" autoComplete="bday" defaultValue={values.birthDate} error={errors.birthDate} />
      <fieldset aria-describedby="gender-error">
        <legend className="text-[0.95rem] text-ink">Sexe</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
          {GENDER_OPTIONS.map((option) => (
            <label key={option.value} className="inline-flex items-center gap-2">
              <input type="radio" name="gender" required value={option.value} defaultChecked={values.gender === option.value} className="size-4 accent-mauve" />
              {option.label}
            </label>
          ))}
        </div>
        <p id="gender-error" className="mt-1 text-sm text-mauve-deep empty:hidden">{errors.gender}</p>
      </fieldset>
      <Submit welcome={welcome} />
    </form>
  );
}
