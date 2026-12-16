import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { StatusBadge } from "@/components/account/status-badge";
import { getAdminDashboard } from "@/lib/admin/dashboard";
import { listAllOrders } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { orderFilterFrom } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

interface TileProps {
  label: string;
  value: string;
  href?: string;
  urgent?: boolean;
}

function Tile({ label, value, href, urgent = false }: TileProps) {
  const body = (
    <>
      <span className="block text-sm text-ink-soft">{label}</span>
      <span className={`mt-1 block font-display text-4xl ${urgent ? "text-mauve-deep" : ""}`}>{value}</span>
    </>
  );
  const className = "block rounded-[4px] border border-line bg-ivory p-5";
  return href ? (
    <Link href={href} className={`${className} transition-colors hover:border-mauve`}>{body}</Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

async function Dashboard() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const [stats, toPrepare] = await Promise.all([
    getAdminDashboard(db),
    listAllOrders(db, orderFilterFrom("en-cours"), ""),
  ]);

  return (
    <div className="space-y-10">
      <section aria-labelledby="todo" className="space-y-4">
        <h2 id="todo" className="font-display text-2xl">À faire</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Commandes à préparer" value={String(stats.toPrepare)} href={`${routes.adminOrders}?statut=en-cours`} urgent={stats.toPrepare > 0} />
          <Tile label="Retours à traiter" value={String(stats.returns)} href={routes.adminReturns} urgent={stats.returns > 0} />
          <Tile label="Demandes sans réponse" value={String(stats.openRequests)} href={routes.adminSupport} urgent={stats.openRequests > 0} />
          <Tile label="Paiements à vérifier" value={String(stats.failedPayments)} href={routes.adminFailedCheckouts} urgent={stats.failedPayments > 0} />
        </div>
      </section>
      <section aria-labelledby="sales" className="space-y-4">
        <h2 id="sales" className="font-display text-2xl">Ventes</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Tile label="Aujourd’hui" value={formatPrice(stats.revenueTodayCents)} />
          <Tile label="30 derniers jours" value={formatPrice(stats.revenue30dCents)} />
          <Tile label="Commandes (30 j)" value={String(stats.orders30d)} href={routes.adminOrders} />
          <Tile label="En cours de livraison" value={String(stats.shippedInTransit)} href={`${routes.adminOrders}?statut=expediees`} />
          <Tile label="Clients" value={String(stats.customers)} href={routes.adminCustomers} />
        </div>
        <p className="text-sm text-ink-soft">Montants TTC, hors commandes remboursées ou annulées.</p>
      </section>
      <section aria-labelledby="prepare" className="space-y-3">
        <h2 id="prepare" className="font-display text-2xl">Prochaines commandes à préparer</h2>
        {toPrepare.length === 0 ? (
          <p className="text-ink-soft">Rien à préparer pour le moment.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {toPrepare.slice(-10).reverse().map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <Link href={routes.adminOrder(order.id)} className="text-mauve-deep underline-offset-4 hover:underline">
                  N° {order.number} · {order.customerName}
                </Link>
                <span className="text-ink-soft">{formatDate(order.createdAt)}</span>
                <StatusBadge status={order.status} />
                <span>{formatPrice(order.totalCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-ink-soft">Les plus anciennes d’abord : elles attendent depuis le plus longtemps.</p>
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <section aria-labelledby="dashboard">
      <h1 id="dashboard" className="font-display text-4xl italic">Tableau de bord</h1>
      <div className="mt-6">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[4px] bg-shell/60" />}>
          <Dashboard />
        </Suspense>
      </div>
    </section>
  );
}
