"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { submitReviewAction, type ReviewFormState } from "@/lib/reviews/actions";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN } from "@/lib/reviews/rules";
import { REVIEW_POINTS } from "@/lib/loyalty/rules";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { INPUT_CLASS } from "../checkout/address-field";
import { buttonClasses } from "../ui/button";
import { StarRatingInput } from "./star-rating-input";

const INITIAL_STATE: ReviewFormState = { error: null, sent: false };

interface ReviewFormProps {
  slug: string;
}

export function ReviewForm({ slug }: ReviewFormProps) {
  const [state, action, pending] = useActionState(submitReviewAction, INITIAL_STATE);
  const hydrated = useHydrated();
  const confirmationRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.sent) confirmationRef.current?.focus();
  }, [state.sent]);

  // Submitted by hand so that a refused review is not wiped by React's form reset.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      await action(data);
    });
  };

  if (state.sent) {
    return (
      <p ref={confirmationRef} tabIndex={-1} role="status" className="rounded-[4px] bg-blush px-6 py-5 focus:outline-none">
        Merci pour votre avis ! Il est publié et {REVIEW_POINTS} points ont été ajoutés à votre compte fidélité.
      </p>
    );
  }

  if (!hydrated) {
    return (
      <div role="status" className="h-80 animate-pulse rounded-[4px] bg-shell/60">
        <span className="sr-only">Chargement du formulaire…</span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-[4px] bg-shell/50 p-6">
      <input type="hidden" name="slug" value={slug} />
      <StarRatingInput describedBy="review-error" />
      <label className="block">
        Votre avis{" "}
        <span className="text-ink-soft">
          ({REVIEW_BODY_MIN} à {REVIEW_BODY_MAX} caractères)
        </span>
        <textarea
          aria-describedby="review-error"
          aria-invalid={state.error ? true : undefined}
          name="body"
          required
          minLength={REVIEW_BODY_MIN}
          maxLength={REVIEW_BODY_MAX}
          rows={5}
          className={INPUT_CLASS}
        />
      </label>
      <p className="text-sm text-ink-soft">
        Votre avis sera publié avec votre prénom et l’initiale de votre nom, tels qu’ils figurent sur votre compte Google.
      </p>
      <p id="review-error" role="alert" className="text-sm text-mauve-deep empty:hidden">
        {state.error}
      </p>
      <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary")}>
        {pending ? "Publication…" : "Publier mon avis"}
      </button>
    </form>
  );
}
