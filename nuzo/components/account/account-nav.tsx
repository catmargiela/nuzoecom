"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { forgetLocalAccount } from "@/lib/account/local-owner";
import { ACCOUNT_TABS, type AccountTab } from "@/lib/account/nav";
import { signOutAction } from "@/lib/auth/actions";
import { routes } from "@/lib/routes";

/** The home tab only matches itself: every account page starts with its path. */
function isCurrent(tab: AccountTab, pathname: string | null): boolean {
  if (!pathname) return false;
  if (tab.href === pathname || tab.also?.includes(pathname)) return true;
  return tab.href !== routes.account && pathname.startsWith(`${tab.href}/`);
}

interface AccountNavListProps {
  /** Path of the current page, or null while it is not known yet. */
  pathname: string | null;
}

/** Tabs of the account area; they slide sideways on small screens. */
export function AccountNavList({ pathname }: AccountNavListProps) {
  const listRef = useRef<HTMLUListElement>(null);

  // On a phone the current tab may be out of view: slide the row (not the page) to it.
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav aria-label="Mon espace" className="min-w-0 flex-1">
      <ul ref={listRef} className="relative flex gap-6 overflow-x-auto px-5 [scrollbar-width:none] sm:gap-8 lg:px-0">
        {ACCOUNT_TABS.map((tab) => (
          <li key={tab.href} className="shrink-0">
            <Link
              href={tab.href}
              aria-current={tab.href === pathname ? "page" : isCurrent(tab, pathname) ? "true" : undefined}
              className="block border-b-2 border-transparent py-4 text-ink-soft transition-colors -outline-offset-2 hover:text-mauve-deep [&[aria-current]]:border-mauve [&[aria-current]]:text-ink"
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Tabs with the current page marked. Reads the URL: render it inside <Suspense>. */
export function AccountNav() {
  return <AccountNavList pathname={usePathname()} />;
}

interface SignOutButtonProps {
  className?: string;
}

export function SignOutButton({ className = "" }: SignOutButtonProps) {
  return (
    <form action={signOutAction} onSubmit={forgetLocalAccount} className={className}>
      <button type="submit" className="py-2 text-ink-soft underline-offset-4 transition-colors hover:text-mauve-deep hover:underline">
        Se déconnecter
      </button>
    </form>
  );
}
