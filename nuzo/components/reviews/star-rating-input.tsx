"use client";

import { useState } from "react";

interface StarRatingInputProps {
  /** Id of the error message, linked to the group for screen readers. */
  describedBy: string;
}

const STARS = [1, 2, 3, 4, 5] as const;

/**
 * Native radio group in natural order (1 to 5), so arrow keys move the way the stars read.
 * Filled stars follow the hovered or chosen value; the others stay outlined.
 */
export function StarRatingInput({ describedBy }: StarRatingInputProps) {
  const [value, setValue] = useState(0);
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;

  return (
    <fieldset aria-describedby={describedBy}>
      <legend>
        Votre note <span className="text-ink-soft">(obligatoire)</span>
      </legend>
      <div className="mt-2 flex gap-1" onMouseLeave={() => setHovered(0)}>
        {STARS.map((star) => (
          <label
            key={star}
            onMouseEnter={() => setHovered(star)}
            className="cursor-pointer rounded-[3px] px-0.5 text-3xl text-mauve-deep has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mauve-deep"
          >
            <input
              type="radio"
              name="rating"
              value={star}
              checked={value === star}
              onChange={() => setValue(star)}
              className="sr-only"
            />
            <span aria-hidden="true">{star <= shown ? "★" : "☆"}</span>
            <span className="sr-only">
              {star} étoile{star > 1 ? "s" : ""}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
