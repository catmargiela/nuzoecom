import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminCard, AdminEmpty, AdminPage, AdminSkeleton, OrderBadge } from "@/components/admin/admin-ui";
import { listReturns } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";

async function Returns() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const returns = await listReturns(db);

  return (
    <AdminPage title="Retours">
      <AdminCard title="Comment traiter un retour">
        <ol className="max-w-3xl list-decimal space-y-1 pl-5 text-ink-soft">
          <li>Envoyez au client les instructions de retour (réponse dans « Demandes clients » ou par e-mail).</li>
          <li>À réception du colis, ouvrez la commande et passez-la en « Retour reçu ». Vous pouvez aussi refuser le retour en la repassant en « Livrée », avec une note.</li>
          <li>Remboursez dans le tableau de bord Stripe, puis passez la commande en « Remboursée » : le client est notifié.</li>
        </ol>
      </AdminCard>
      <AdminCard flush>
        {returns.length === 0 ? (
          <AdminEmpty title="Aucun retour en cours">Les demandes de retour apparaîtront ici.</AdminEmpty>
        ) : (
          <ul className="divide-y divide-[#ebebeb]">
            {returns.map((item) => (
              <li key={item.id} className="relative px-4 py-3 transition-colors hover:bg-[#f7f7f7]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={routes.adminOrder(item.id)} className="font-semibold after:absolute after:inset-0">
                    Commande #{item.number}
                  </Link>
                  <OrderBadge status={item.status} />
                  <span className="ml-auto tabular-nums">{formatPrice(item.totalCents)}</span>
                </div>
                <p className="text-ink-soft">{item.customerName} · {item.email}</p>
                <p className="mt-1">{item.reason ?? "Retour enregistré sans motif."}</p>
                {item.requestedAt ? <p className="text-xs text-ink-soft">Demandé le {formatDate(item.requestedAt)}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminReturnsPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="Retours" />}>
      <Returns />
    </Suspense>
  );
}
