"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { INPUT_CLASS } from "@/components/checkout/address-field";
import { buttonClasses } from "@/components/ui/button";
import { saveProfileAction, type ProfileFormState } from "@/lib/account/profile-actions";
import { guarded } from "@/lib/forms/guarded";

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
  pending: boolean;
}

function Submit({ welcome, pending }: SubmitProps) {
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary")}>
      {pending ? "Enregistrement…" : welcome ? "Continuer" : "Enregistrer"}
    </button>
  );
}

interface ProfileFormProps {
  values: ProfileValues;
  /** Right after sign-up: saving leads on to `next`. */
  welcome: boolean;
  next: string;
}

export function ProfileForm({ values, welcome, next }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(guarded(saveProfileAction), INITIAL);
  const errors = state.fieldErrors;

  // Submitted by hand once hydrated: React resets a form after its action, which would
  // wipe the answers when the server reports a missing field. The action stays for before.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };

  return (
    <form action={formAction} onSubmit={submit} className="max-w-xl space-y-6" noValidate>
      {welcome ? <input type="hidden" name="next" value={next} /> : null}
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
      <Submit welcome={welcome} pending={pending} />
    </form>
  );
}
