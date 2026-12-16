import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { listFailedCheckouts } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";

const REASONS: Readonly<Record<string, string>> = {
  missing_items: "Aucun article",
  missing_product_data: "Produit sans référence NUZO",
  missing_customer: "E-mail client manquant",
  missing_address: "Adresse incomplète",
  amount_mismatch: "Montants incohérents",
};

async function FailedList() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const rows = await listFailedCheckouts(db);
  if (rows.length === 0) return <p className="text-ink-soft">Aucun paiement à vérifier.</p>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map((row) => (
        <li key={row.stripeSessionId} className="flex flex-wrap justify-between gap-3 py-3">
          <span>
            {REASONS[row.reason] ?? row.reason}
            <span className="block text-sm text-ink-soft">{row.stripeSessionId}</span>
          </span>
          <span className="text-ink-soft">{formatDate(row.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function FailedCheckoutsPage() {
  return (
    <section aria-labelledby="failed">
      <h1 id="failed" className="font-display text-4xl italic">Paiements à vérifier</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Paiements reçus que le site n’a pas pu transformer en commande. Retrouvez chacun dans Stripe en collant son
        identifiant dans la recherche du tableau de bord, puis traitez-le à la main (envoi ou remboursement).
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-[4px] bg-shell/60" />}>
          <FailedList />
        </Suspense>
      </div>
    </section>
  );
}
