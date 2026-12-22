import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeftIcon } from "./icons";

interface BackLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
}

/** "Back to the list" link, with the same line chevron as the rest of the site. */
export function BackLink({ href, children, className = "" }: BackLinkProps) {
  return (
    <Link href={href} className={`inline-flex items-center gap-1.5 text-ink-soft transition-colors hover:text-mauve-deep ${className}`}>
      <ChevronLeftIcon aria-hidden="true" className="text-[1.1em]" />
      {children}
    </Link>
  );
}
