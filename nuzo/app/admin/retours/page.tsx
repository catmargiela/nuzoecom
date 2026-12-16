import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { StatusBadge } from "@/components/account/status-badge";
import { listReturns } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";

async function ReturnsList() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const returns = await listReturns(db);
  if (returns.length === 0) return <p className="text-ink-soft">Aucun retour en cours.</p>;

  return (
    <ul className="space-y-4">
      {returns.map((item) => (
        <li key={item.id} className="rounded-[4px] border border-line bg-ivory p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Link href={routes.adminOrder(item.id)} className="font-display text-xl text-mauve-deep underline-offset-4 hover:underline">
              Commande n° {item.number}
            </Link>
            <StatusBadge status={item.status} />
            <span className="text-ink-soft">{item.customerName} · {item.email}</span>
            <span className="ml-auto">{formatPrice(item.totalCents)}</span>
          </div>
          <p className="mt-2">{item.reason ?? "Retour enregistré sans motif."}</p>
          {item.requestedAt ? <p className="text-sm text-ink-soft">Demandé le {formatDate(item.requestedAt)}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export default function AdminReturnsPage() {
  return (
    <section aria-labelledby="returns">
      <h1 id="returns" className="font-display text-4xl italic">Retours</h1>
      <ol className="mt-3 max-w-3xl list-decimal space-y-1 pl-5 text-ink-soft">
        <li>Envoyez au client les instructions de retour (réponse dans « Demandes clients » ou par e-mail).</li>
        <li>À réception du colis, ouvrez la commande et passez-la en « Retour reçu ». Vous pouvez aussi refuser le retour en la repassant en « Livrée », avec une note.</li>
        <li>Remboursez dans le tableau de bord Stripe, puis passez la commande en « Remboursée » : le client est notifié.</li>
      </ol>
      <div className="mt-8">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <ReturnsList />
        </Suspense>
      </div>
    </section>
  );
}
