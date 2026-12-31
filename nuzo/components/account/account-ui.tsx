import Link from "next/link";
import type { ReactNode } from "react";

/** Text link used in the account cards. */
export const ACCOUNT_LINK = "text-mauve-deep underline-offset-4 hover:underline";

/** Large soft panel of the account home. */
export const ACCOUNT_PANEL = "rounded-[20px] bg-ivory shadow-[0_24px_60px_-44px_rgba(90,50,54,0.55)]";

interface AccountTitleProps {
  children: ReactNode;
  /** Sentence under the title. */
  lead?: ReactNode;
  /** Shown at the right of the title (below it on small screens). */
  actions?: ReactNode;
}

/** Heading of an account page. */
export function AccountTitle({ children, lead, actions }: AccountTitleProps) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="font-display text-4xl italic lg:text-5xl">{children}</h1>
        {lead ? <div className="mt-2 text-ink-soft">{lead}</div> : null}
      </div>
      {actions}
    </div>
  );
}

interface AccountCardProps {
  title?: string;
  /** Link at the right of the card's title. */
  link?: { readonly href: string; readonly label: string };
  className?: string;
  children: ReactNode;
}

/** Card of the account area. */
export function AccountCard({ title, link, className = "", children }: AccountCardProps) {
  return (
    <section className={`rounded-[6px] border border-line bg-ivory p-5 sm:p-6 ${className}`}>
      {title ? (
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl">{title}</h2>
          {link ? (
            <Link href={link.href} className={`shrink-0 ${ACCOUNT_LINK}`}>
              {link.label}
              <span className="sr-only"> : {title}</span>
            </Link>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

interface AccountSkeletonProps {
  className?: string;
}

export function AccountSkeleton({ className = "h-72" }: AccountSkeletonProps) {
  return (
    <div role="status" className={`animate-pulse rounded-[6px] bg-shell/60 ${className}`}>
      <span className="sr-only">Chargement…</span>
    </div>
  );
}
