import Link from "next/link";
import type { ReactNode } from "react";
import type { SavedAddress } from "@/lib/account/addresses";
import { routes } from "@/lib/routes";
import { ACCOUNT_LINK, ACCOUNT_PANEL } from "./account-ui";

interface DetailProps {
  title: string;
  link: { readonly href: string; readonly label: string };
  children: ReactNode;
}

function Detail({ title, link, children }: DetailProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0 wrap-anywhere">
        <h3 className="text-sm text-ink-soft">{title}</h3>
        {children}
      </div>
      <Link href={link.href} className={`shrink-0 ${ACCOUNT_LINK}`}>
        {link.label}
        <span className="sr-only"> : {title}</span>
      </Link>
    </div>
  );
}

export interface AccountDetailsProps {
  fullName: string;
  email: string;
  address: SavedAddress | null;
}

/** Profile and delivery address, each with its edit link. */
export function AccountDetails({ fullName, email, address }: AccountDetailsProps) {
  return (
    <section className={`p-5 sm:p-7 ${ACCOUNT_PANEL}`}>
      <h2 className="font-display text-2xl italic">Mes informations</h2>
      <div className="mt-1 divide-y divide-line">
        <Detail title="Profil" link={{ href: routes.profile, label: "Modifier" }}>
          {fullName ? <p>{fullName}</p> : null}
          <p>{email}</p>
        </Detail>
        <Detail
          title="Adresse de livraison"
          link={address ? { href: routes.addresses, label: "Gérer" } : { href: `${routes.addresses}?ajouter=1`, label: "Ajouter" }}
        >
          {address ? (
            <address className="not-italic">
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}
              <br />
              {address.postalCode} {address.city}
            </address>
          ) : (
            <p>Aucune adresse enregistrée</p>
          )}
        </Detail>
      </div>
    </section>
  );
}
