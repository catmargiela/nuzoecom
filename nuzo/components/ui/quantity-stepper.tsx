import { MinusIcon, PlusIcon } from "./icons";

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  label: string;
  size?: "sm" | "md";
}

/**
 * Limits use aria-disabled instead of disabled, so a keyboard user who reaches
 * the minimum or maximum keeps focus on the button instead of losing it.
 */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  label,
  size = "md",
}: QuantityStepperProps) {
  const buttonSize = size === "sm" ? "size-8" : "size-11";
  const buttonClass = `inline-flex ${buttonSize} items-center justify-center text-ink transition-colors hover:bg-blush aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent`;
  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center rounded-[3px] border border-line bg-ivory"
    >
      <button
        type="button"
        aria-label="Diminuer la quantité"
        aria-disabled={atMin}
        onClick={() => {
          if (!atMin) onChange(value - 1);
        }}
        className={buttonClass}
      >
        <MinusIcon />
      </button>
      <output aria-live="polite" className="w-8 text-center tabular-nums">
        {value}
      </output>
      <button
        type="button"
        aria-label="Augmenter la quantité"
        aria-disabled={atMax}
        onClick={() => {
          if (!atMax) onChange(value + 1);
        }}
        className={buttonClass}
      >
        <PlusIcon />
      </button>
    </div>
  );
}
