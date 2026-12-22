import type { ReactNode } from "react";
import { ArchMark } from "@/components/brand/logo";

interface AuthPageProps {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  children: ReactNode;
}

/** Centred layout shared by sign-in, sign-up and password pages. */
export function AuthPage({ eyebrow, title, intro, children }: AuthPageProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center lg:py-24">
      <ArchMark className="h-20 w-auto text-ink" />
      <p className="eyebrow mt-8">{eyebrow}</p>
      <h1 className="mt-4 font-display text-5xl italic">{title}</h1>
      <p className="mt-4 text-lg text-ink-soft">{intro}</p>
      {children}
    </div>
  );
}

/** "ou" between the Google button and the e-mail form. */
export function OrDivider() {
  return (
    <div className="mt-8 flex w-full items-center gap-4 text-sm text-ink-soft" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      ou
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function FieldsPlaceholder() {
  return <div aria-hidden="true" className="mt-8 h-64 w-full animate-pulse rounded-[3px] bg-shell" />;
}
