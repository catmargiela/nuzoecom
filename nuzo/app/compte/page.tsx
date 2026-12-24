import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { getProfile, isProfileComplete } from "@/lib/account/profile";
import { requireAccount } from "@/lib/account/session";
import { isAdmin } from "@/lib/admin/session";
import { ButtonLink } from "@/components/ui/button";
import { getDb, type Database } from "@/lib/db/client";
import type { OrderStatus } from "@/lib/db/schema";
import { countOrdersByStatus } from "@/lib/orders/queries";
import { ORDER_FILTERS } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mon espace", robots: { index: false } };

/** Order filters shown as counters (all except "toutes"). */
const COUNTERS = ORDER_FILTERS.filter((filter) => filter.statuses !== null);

const SHORTCUTS = [
  { label: "Mes notifications", href: routes.notifications },
  { label: "Nous contacter", href: routes.contact },
  { label: "Mes adresses", href: routes.addresses },
  { label: "Mes favoris", href: routes.favorites },
] as const;

function firstNameOf(name: string | null): string | null {
  return name ? name.split(/\s+/)[0] : null;
}

interface OrderCountersProps {
  db: Database;
  email: string;
}

async function OrderCounters({ db, email }: OrderCountersProps) {
  const counts = await countOrdersByStatus(db, email);
  const sum = (statuses: readonly OrderStatus[]): number => statuses.reduce((total, s) => total + (counts[s] ?? 0), 0);
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {COUNTERS.map((filter) => (
        <li key={filter.slug}>
          <Link
            href={`${routes.orders}?statut=${filter.slug}`}
            className="block rounded-[4px] border border-line bg-ivory px-4 py-5 text-center transition-colors hover:border-mauve"
          >
            <span className="block font-display text-4xl">{sum(filter.statuses)}</span>
            <span className="mt-1 block text-[0.95rem] text-ink-soft">{filter.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Dashboard() {
  const account = await requireAccount(routes.account);
  const db = getDb();
  const profile = db ? await getProfile(db, account.email) : null;
  // First visit to the account, or a profile with a gap: the profile comes first.
  if (db && !isProfileComplete(profile)) redirect(`${routes.profile}?bienvenue=1`);
  const firstName = profile?.firstName ?? firstNameOf(account.name);

  return (
    <div className="space-y-12">
      <div className="border-b border-line pb-8">
        <h2 className="font-display text-4xl italic">Bonjour{firstName ? ` ${firstName}` : ""}</h2>
        <p className="mt-2 text-ink-soft">{account.email}</p>
        {isAdmin(account.email) ? (
          <ButtonLink href={routes.admin} className="mt-5">
            Ouvrir le back-office
          </ButtonLink>
        ) : null}
      </div>
      <section aria-labelledby="orders-overview">
        <div className="flex items-end justify-between gap-4">
          <h2 id="orders-overview" className="font-display text-3xl">Mes commandes</h2>
          <Link href={routes.orders} className="text-mauve-deep underline-offset-4 hover:underline">
            Tout voir
          </Link>
        </div>
        <div className="mt-5">{db ? <OrderCounters db={db} email={account.email} /> : <DatabaseUnavailable />}</div>
      </section>
      <section aria-labelledby="shortcuts">
        <h2 id="shortcuts" className="font-display text-3xl">Raccourcis</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.href}>
              <Link
                href={shortcut.href}
                className="block rounded-[4px] border border-line px-5 py-4 transition-colors hover:border-mauve hover:text-mauve-deep"
              >
                {shortcut.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[4px] bg-shell/60" />}>
      <Dashboard />
    </Suspense>
  );
}
