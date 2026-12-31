import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminCard, AdminEmpty, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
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

async function FailedCheckouts() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const rows = await listFailedCheckouts(db);
  return (
    <AdminPage
      title="Paiements à vérifier"
      subtitle="Paiements reçus que le site n’a pas pu transformer en commande. Retrouvez chacun dans Stripe en collant son identifiant dans la recherche du tableau de bord, puis traitez-le à la main (envoi ou remboursement)."
    >
      <AdminCard flush>
        {rows.length === 0 ? (
          <AdminEmpty title="Aucun paiement à vérifier">Tous les paiements ont bien donné une commande.</AdminEmpty>
        ) : (
          <ul className="divide-y divide-[#ebebeb]">
            {rows.map((row) => (
              <li key={row.stripeSessionId} className="flex flex-wrap justify-between gap-x-3 gap-y-1 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-semibold">{REASONS[row.reason] ?? row.reason}</span>
                  <span className="block text-xs break-all text-ink-soft">{row.stripeSessionId}</span>
                </span>
                <span className="text-ink-soft">{formatDate(row.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </AdminPage>
  );
}

export default function FailedCheckoutsPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="Paiements à vérifier" />}>
      <FailedCheckouts />
    </Suspense>
  );
}
