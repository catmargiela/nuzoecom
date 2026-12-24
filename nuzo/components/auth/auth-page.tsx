import type { ReactNode } from "react";
import { ArchMark } from "@/components/brand/logo";

interface AuthPageProps {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  children: ReactNode;
  /** Links shown under the card, such as "Créer un compte". */
  footer?: ReactNode;
}

/** Compact card shared by sign-in, sign-up and password pages. */
export function AuthPage({ eyebrow, title, intro, children, footer }: AuthPageProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-14 text-center lg:py-16">
      <ArchMark className="h-12 w-auto text-ink" />
      <div className="mt-6 w-full rounded-[6px] border border-line bg-white/60 px-6 py-8 shadow-[0_28px_56px_-40px_rgba(90,50,54,0.55)] sm:px-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 font-display text-4xl italic">{title}</h1>
        <p className="mt-3 text-ink-soft">{intro}</p>
        {children}
      </div>
      {footer ? <div className="mt-6 space-y-3 text-ink-soft">{footer}</div> : null}
    </div>
  );
}

/** "ou" between the e-mail form and the Google button. */
export function OrDivider() {
  return (
    <div className="mt-6 flex w-full items-center gap-4 text-sm text-ink-soft" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      ou
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function FieldsPlaceholder() {
  return <div aria-hidden="true" className="mt-6 h-64 w-full animate-pulse rounded-[3px] bg-shell" />;
}
