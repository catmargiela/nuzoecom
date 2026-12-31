import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountNotice, DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountCard, AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { SavedAddressForm } from "@/components/account/saved-address-form";
import { buttonClasses } from "@/components/ui/button";
import { deleteAddressAction, setDefaultAddressAction } from "@/lib/account/address-actions";
import { listAddresses, MAX_ADDRESSES, type SavedAddress } from "@/lib/account/addresses";
import { requireAccount } from "@/lib/account/session";
import { SHIPPING_COUNTRIES } from "@/lib/checkout/address";
import { getDb } from "@/lib/db/client";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mes adresses", robots: { index: false } };

const countryName = (code: string): string => SHIPPING_COUNTRIES.find((c) => c.code === code)?.name ?? code;
const LINK_CLASS = "text-mauve-deep underline-offset-4 hover:underline";

interface AddressCardProps {
  address: SavedAddress;
}

function AddressCard({ address }: AddressCardProps) {
  return (
    <li className="rounded-[6px] border border-line bg-ivory p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <address className="not-italic">
          <span className="font-display text-xl">
            {address.firstName} {address.lastName}
          </span>
          <span className="block text-ink-soft">
            {address.line1}
            {address.line2 ? `, ${address.line2}` : ""}
            <br />
            {address.postalCode} {address.city}, {countryName(address.country)}
            <br />
            {address.phone}
          </span>
        </address>
        {address.isDefault ? <span className="rounded-full bg-blush px-3 py-1 text-sm text-mauve-deep">Par défaut</span> : null}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        <Link href={`${routes.addresses}?modifier=${address.id}`} className={LINK_CLASS}>
          Modifier
        </Link>
        {address.isDefault ? null : (
          <form action={setDefaultAddressAction}>
            <input type="hidden" name="id" value={address.id} />
            <button type="submit" className={LINK_CLASS}>Définir par défaut</button>
          </form>
        )}
        <form action={deleteAddressAction}>
          <input type="hidden" name="id" value={address.id} />
          <button type="submit" className={LINK_CLASS}>Supprimer</button>
        </form>
      </div>
    </li>
  );
}

async function AddressesContent({ searchParams }: Pick<PageProps<"/compte/adresses">, "searchParams">) {
  const params = await searchParams;
  const account = await requireAccount(routes.addresses);
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const list = await listAddresses(db, account.email);

  const editing = list.find((address) => address.id === params.modifier);
  if (editing) {
    // Only what the form needs crosses to the browser.
    const initial = {
      id: editing.id,
      firstName: editing.firstName,
      lastName: editing.lastName,
      phone: editing.phone,
      line1: editing.line1,
      line2: editing.line2 ?? "",
      postalCode: editing.postalCode,
      city: editing.city,
      country: editing.country,
      isDefault: editing.isDefault,
    };
    return (
      <AccountCard title="Modifier l’adresse" className="max-w-3xl">
        <SavedAddressForm initial={initial} />
      </AccountCard>
    );
  }
  if (params.ajouter === "1" && list.length < MAX_ADDRESSES) {
    return (
      <AccountCard title="Nouvelle adresse" className="max-w-3xl">
        <SavedAddressForm />
      </AccountCard>
    );
  }

  return (
    <div className="space-y-6">
      {list.length === 0 ? (
        <AccountNotice title="Aucune adresse enregistrée.">
          Ajoutez-en une : elle sera proposée automatiquement à votre prochaine commande.
        </AccountNotice>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((address) => (
            <AddressCard key={address.id} address={address} />
          ))}
        </ul>
      )}
      {list.length < MAX_ADDRESSES ? (
        <Link href={`${routes.addresses}?ajouter=1`} className={buttonClasses("primary")}>
          Ajouter une adresse
        </Link>
      ) : (
        <p className="text-ink-soft">Vous avez atteint le maximum de {MAX_ADDRESSES} adresses.</p>
      )}
    </div>
  );
}

export default function AddressesPage({ searchParams }: PageProps<"/compte/adresses">) {
  return (
    <>
      <AccountTitle>Mes adresses</AccountTitle>
      <Suspense fallback={<AccountSkeleton />}>
        <AddressesContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
