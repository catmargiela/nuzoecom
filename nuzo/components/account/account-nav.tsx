"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { forgetLocalAccount } from "@/lib/account/local-owner";
import { ACCOUNT_NAV } from "@/lib/account/nav";
import { signOutAction } from "@/lib/auth/actions";
import { routes } from "@/lib/routes";

interface AccountNavListProps {
  /** Path of the current page, or null while it is not known yet. */
  pathname: string | null;
}

/** Sidebar of the account area. The current page is marked from the path (query strings ignored). */
export function AccountNavList({ pathname }: AccountNavListProps) {
  return (
    <nav aria-label="Mon espace" className="space-y-8">
      {ACCOUNT_NAV.map((section) => (
        <div key={section.title}>
          <h2 className="font-display text-2xl">{section.title}</h2>
          <ul className="mt-2 space-y-0.5">
            {section.links.map((link) => {
              // An order's detail page belongs to "Toutes les commandes".
              const current =
                !link.href.includes("?") &&
                (link.href === pathname || (link.href === routes.orders && !!pathname?.startsWith(`${routes.orders}/`)));
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={current ? "page" : undefined}
                    className="block rounded-[3px] px-3 py-1.5 text-ink-soft transition-colors hover:bg-blush hover:text-mauve-deep aria-[current=page]:bg-blush aria-[current=page]:text-mauve-deep"
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <form action={signOutAction} onSubmit={forgetLocalAccount}>
        <button type="submit" className="font-display text-2xl transition-colors hover:text-mauve-deep">
          Se déconnecter
        </button>
      </form>
    </nav>
  );
}

/** Sidebar with the current page marked. Reads the URL: render it inside <Suspense>. */
export function AccountNav() {
  return <AccountNavList pathname={usePathname()} />;
}
