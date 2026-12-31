import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountNotice, DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountCard, AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { requireAccount } from "@/lib/account/session";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { getLoyaltyBalance, listLoyaltyEntries } from "@/lib/loyalty/queries";
import { FREE_SHIPPING_POINTS, LOYALTY_REASON_LABELS, POINTS_PER_EURO, REVIEW_POINTS } from "@/lib/loyalty/rules";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Ma fidélité", robots: { index: false } };

function Rules() {
  return (
    <ul className="mt-6 grid gap-4 text-ink-soft sm:grid-cols-3">
      <li className="rounded-[6px] border border-line bg-ivory px-5 py-4">
        <span className="block font-display text-2xl text-ink">{POINTS_PER_EURO} point par euro</span>
        dépensé en produits, crédité dès le paiement.
      </li>
      <li className="rounded-[6px] border border-line bg-ivory px-5 py-4">
        <span className="block font-display text-2xl text-ink">{REVIEW_POINTS} points par avis</span>
        sur un produit que vous avez reçu.
      </li>
      <li className="rounded-[6px] border border-line bg-ivory px-5 py-4">
        <span className="block font-display text-2xl text-ink">{FREE_SHIPPING_POINTS} points</span>
        = la livraison offerte, à choisir au moment de commander.
      </li>
    </ul>
  );
}

async function LoyaltyContent() {
  const account = await requireAccount(routes.loyalty);
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const [balance, entries] = await Promise.all([getLoyaltyBalance(db, account.email), listLoyaltyEntries(db, account.email)]);
  const missing = Math.max(FREE_SHIPPING_POINTS - balance, 0);

  return (
    <>
      <div className="rounded-[6px] border border-line bg-ivory p-6">
        <p className="font-display text-5xl tabular-nums">
          {balance} <span className="text-3xl">point{Math.abs(balance) > 1 ? "s" : ""}</span>
        </p>
        <p className="mt-2 text-ink-soft">
          {missing === 0
            ? "Vous pouvez profiter de la livraison offerte sur votre prochaine commande."
            : `Encore ${missing} point${missing > 1 ? "s" : ""} pour la livraison offerte.`}
        </p>
      </div>
      <Rules />
      <p className="mt-4 text-sm text-ink-soft">
        Les points d’une commande annulée ou retournée sont retirés ; une livraison offerte sur une commande annulée vous
        est rendue.
      </p>
      <AccountCard title="Historique" className="mt-6">
        {entries.length === 0 ? (
          <AccountNotice title="Aucun point pour le moment.">Vos points apparaîtront ici après votre première commande.</AccountNotice>
        ) : (
          <ul className="divide-y divide-line">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-baseline gap-4 py-3">
                <span className="flex-1">
                  {LOYALTY_REASON_LABELS[entry.reason]}
                  {entry.orderNumber ? <span className="text-ink-soft"> · commande n° {entry.orderNumber}</span> : null}
                  {entry.pending ? <span className="text-ink-soft"> · réservée pour un paiement en cours</span> : null}
                </span>
                <span className="text-sm text-ink-soft">{formatDate(entry.createdAt)}</span>
                <span className={`w-16 text-right tabular-nums ${entry.points > 0 ? "text-mauve-deep" : "text-ink-soft"}`}>
                  {entry.points > 0 ? `+${entry.points}` : entry.points}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AccountCard>
    </>
  );
}

export default function LoyaltyPage() {
  return (
    <>
      <AccountTitle>Ma fidélité</AccountTitle>
      <Suspense fallback={<AccountSkeleton />}>
        <LoyaltyContent />
      </Suspense>
    </>
  );
}
