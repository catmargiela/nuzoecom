import Link from "next/link";
import type { ReactNode } from "react";
import { routes } from "@/lib/routes";

/** The `jeton` of an e-mail link, if it looks like one (checked for real on submit). */
export function tokenFrom(params: Record<string, string | string[] | undefined>): string | null {
  const value = params.jeton;
  return typeof value === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(value) ? value : null;
}

interface MissingTokenProps {
  retryHref: string;
  retryLabel: string;
}

/** Shown when the page is opened without a usable link. */
export function MissingToken({ retryHref, retryLabel }: MissingTokenProps): ReactNode {
  return (
    <div className="mt-6 w-full space-y-4 rounded-[3px] bg-blush px-4 py-4 text-left">
      <p>Ce lien est incomplet. Ouvrez-le directement depuis l’e-mail reçu, ou demandez-en un nouveau.</p>
      <p className="flex flex-wrap gap-4">
        <Link href={retryHref} className="text-mauve-deep underline underline-offset-4">
          {retryLabel}
        </Link>
        <Link href={routes.signIn} className="text-mauve-deep underline underline-offset-4">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
