"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { forgetLocalAccount } from "@/lib/account/local-owner";
import { ACCOUNT_MENU } from "@/lib/account/nav";
import { signOutAction } from "@/lib/auth/actions";
import { useDisclosure } from "@/lib/hooks/use-disclosure";
import { routes } from "@/lib/routes";
import { GiftIcon, UserIcon } from "../ui/icons";

const ITEM_CLASS = "block rounded-[3px] px-4 py-2.5 transition-colors hover:bg-blush hover:text-mauve-deep";

export interface AccountViewer {
  readonly firstName: string | null;
}

interface AccountMenuProps {
  /** The signed-in customer, null for a visitor, undefined while the session is read. */
  viewer: AccountViewer | null | undefined;
  /** Loyalty summary, rendered on the server; only given for a signed-in customer. */
  points?: ReactNode;
}

/**
 * Account icon of the header and its menu. Visitors are offered to sign in; signed-in
 * customers are greeted and can sign out instead.
 */
export function AccountMenu({ viewer, points }: AccountMenuProps) {
  const { open, setOpen, rootRef, buttonRef, onBlur } = useDisclosure();
  const panelId = useId();
  const close = (): void => setOpen(false);
  // The points card already links to the loyalty page.
  const links = points ? ACCOUNT_MENU.filter((link) => link.href !== routes.loyalty) : ACCOUNT_MENU;

  return (
    <div ref={rootRef} className="relative" onBlur={onBlur}>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Mon compte"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex size-11 items-center justify-center rounded-full text-[1.45rem] transition-colors hover:bg-blush"
      >
        <UserIcon />
      </button>
      <div id={panelId} hidden={!open} className="absolute top-full right-0 z-50 pt-3 max-sm:-right-11">
        <div className="max-h-[calc(100dvh-9rem)] w-72 animate-fade-in overflow-y-auto overscroll-contain rounded-[4px] border border-line bg-ivory p-2 shadow-[0_18px_40px_-24px_rgba(90,50,54,0.45)]">
          {viewer === null ? (
            <Link href={routes.signIn} onClick={close} className={`${ITEM_CLASS} font-display text-xl`}>
              Se connecter / Créer un compte
            </Link>
          ) : null}
          {viewer ? (
            <p className="px-4 pt-2 pb-1 font-display text-xl">Bonjour{viewer.firstName ? ` ${viewer.firstName}` : ""}</p>
          ) : null}
          {points ? (
            <Link
              href={routes.loyalty}
              onClick={close}
              className="mx-2 my-2 flex items-center gap-3 rounded-[4px] bg-blush px-4 py-3 transition-colors hover:bg-shell"
            >
              <GiftIcon className="shrink-0 text-2xl text-mauve" />
              <span className="min-w-0">{points}</span>
            </Link>
          ) : null}
          <Link href={routes.account} onClick={close} className={ITEM_CLASS}>
            Mon espace
          </Link>
          <hr className="mx-4 my-2 border-line" />
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={close} className={ITEM_CLASS}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          {viewer ? (
            <>
              <hr className="mx-4 my-2 border-line" />
              <form action={signOutAction} onSubmit={forgetLocalAccount}>
                <button type="submit" className={`${ITEM_CLASS} w-full text-left`}>
                  Se déconnecter
                </button>
              </form>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
