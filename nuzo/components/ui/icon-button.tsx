import type { ComponentProps } from "react";

interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label"> {
  label: string;
}

/** Round 44px touch target holding a single icon; the label is read by screen readers. */
export function IconButton({ label, className = "", children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`relative inline-flex size-11 items-center justify-center rounded-full text-[1.45rem] text-ink transition-colors hover:bg-blush ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
