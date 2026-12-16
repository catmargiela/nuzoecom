import Link from "next/link";
import type { ComponentProps } from "react";

type ButtonVariant = "primary" | "outline";

const BASE =
  "inline-flex items-center justify-center gap-3 rounded-[3px] px-7 py-3.5 text-[1.05rem] tracking-wide transition-colors duration-300 [&_svg]:text-[1.15em] [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg]:translate-x-0.5 disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS: Readonly<Record<ButtonVariant, string>> = {
  primary:
    "bg-mauve text-ivory shadow-[0_10px_24px_-14px_rgba(90,50,54,0.7)] hover:bg-mauve-deep",
  outline: "border border-mauve/70 text-ink hover:bg-mauve hover:text-ivory",
};

export function buttonClasses(variant: ButtonVariant = "primary", extra = ""): string {
  return `${BASE} ${VARIANTS[variant]} ${extra}`.trim();
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
}

export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, className)} {...props} />;
}
