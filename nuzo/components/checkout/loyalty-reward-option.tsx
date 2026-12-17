"use client";

import { FREE_SHIPPING_POINTS } from "@/lib/loyalty/rules";

interface LoyaltyRewardOptionProps {
  /** Points of the signed-in account when the page was loaded. */
  points: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Lets a customer with enough points ask for free shipping; otherwise says how many are missing. */
export function LoyaltyRewardOption({ points, checked, onChange }: LoyaltyRewardOptionProps) {
  if (points < FREE_SHIPPING_POINTS) {
    return (
      <p className="rounded-[4px] border border-line px-5 py-4 text-sm text-ink-soft">
        Vous avez {points} point{points > 1 ? "s" : ""} de fidélité. Encore {FREE_SHIPPING_POINTS - points} pour obtenir la
        livraison offerte.
      </p>
    );
  }
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[4px] border border-mauve/50 bg-shell/60 px-5 py-4">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-4 accent-mauve-deep"
      />
      <span>
        Utiliser {FREE_SHIPPING_POINTS} points pour la livraison offerte
        <span className="block text-sm text-ink-soft">Vous avez {points} points.</span>
      </span>
    </label>
  );
}
