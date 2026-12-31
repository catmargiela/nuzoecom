import Link from "next/link";
import type { AdminDashboard } from "@/lib/admin/dashboard";
import type { listAllOrders } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { ChevronRightIcon } from "../ui/icons";
import { ADMIN_LINK, AdminCard, AdminEmpty, AdminPage } from "./admin-ui";
import { OrdersTable } from "./orders-table";
import { SalesChart } from "./sales-chart";

interface MetricProps {
  label: string;
  value: string;
  href?: string;
}

function Metric({ label, value, href }: MetricProps) {
  const body = (
    <>
      <span className="block text-xs font-semibold text-ink-soft">{label}</span>
      <span className="mt-1 block text-lg font-bold tabular-nums">{value}</span>
    </>
  );
  const className = "block rounded-lg px-3 py-2";
  return href ? (
    <Link href={href} className={`${className} transition-colors hover:bg-[#f1f1f1]`}>{body}</Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

interface TaskProps {
  count: number;
  one: string;
  many: string;
  href: string;
}

function Task({ count, one, many, href }: TaskProps) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 items-center gap-3 px-4 py-2 transition-colors hover:bg-[#f7f7f7]">
        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#ffef9d] px-1.5 font-bold text-[#4f4700] tabular-nums">{count}</span>
        <span className="font-medium">{count > 1 ? many : one}</span>
        <ChevronRightIcon strokeWidth={2} className="ml-auto text-base text-ink-soft" />
      </Link>
    </li>
  );
}

interface DashboardViewProps {
  stats: AdminDashboard;
  /** Orders waiting to be prepared, newest first. */
  toPrepare: Awaited<ReturnType<typeof listAllOrders>>;
}

export function DashboardView({ stats, toPrepare }: DashboardViewProps) {
  const ordersToPrepare = `${routes.adminOrders}?statut=en-cours`;
  const tasks: readonly TaskProps[] = [
    { count: stats.toPrepare, one: "commande à préparer", many: "commandes à préparer", href: ordersToPrepare },
    { count: stats.returns, one: "retour à traiter", many: "retours à traiter", href: routes.adminReturns },
    { count: stats.openRequests, one: "demande sans réponse", many: "demandes sans réponse", href: routes.adminSupport },
    { count: stats.failedPayments, one: "paiement à vérifier", many: "paiements à vérifier", href: routes.adminFailedCheckouts },
  ].filter((task) => task.count > 0);

  return (
    <AdminPage title="Accueil">
      <AdminCard flush>
        <div className="grid grid-cols-2 gap-1 p-2 sm:grid-cols-3 lg:grid-cols-5">
          <Metric label="Ventes du jour" value={formatPrice(stats.revenueTodayCents)} />
          <Metric label="Ventes sur 30 jours" value={formatPrice(stats.revenue30dCents)} />
          <Metric label="Commandes sur 30 jours" value={String(stats.orders30d)} href={routes.adminOrders} />
          <Metric label="En cours de livraison" value={String(stats.shippedInTransit)} href={`${routes.adminOrders}?statut=expediees`} />
          <Metric label="Clients" value={String(stats.customers)} href={routes.adminCustomers} />
        </div>
      </AdminCard>
      <AdminCard title="À faire" flush>
        {tasks.length === 0 ? (
          <p className="px-4 pb-4 text-ink-soft">Tout est à jour, rien ne vous attend.</p>
        ) : (
          <ul className="divide-y divide-[#ebebeb] border-t border-line">
            {tasks.map((task) => <Task key={task.href} {...task} />)}
          </ul>
        )}
      </AdminCard>
      <AdminCard title="Ventes des 30 derniers jours">
        <SalesChart days={stats.dailySales} />
        <p className="mt-3 text-xs text-ink-soft">Montants TTC, hors commandes remboursées ou annulées.</p>
      </AdminCard>
      <AdminCard
        title="Prochaines commandes à préparer"
        action={toPrepare.length > 0 ? <Link href={ordersToPrepare} className={ADMIN_LINK}>Tout voir</Link> : null}
        flush
      >
        {toPrepare.length === 0 ? (
          <AdminEmpty title="Rien à préparer">Les nouvelles commandes payées apparaîtront ici.</AdminEmpty>
        ) : (
          <>
            <OrdersTable orders={toPrepare.slice(-10).reverse()} />
            <p className="border-t border-line px-4 py-3 text-xs text-ink-soft">
              Les plus anciennes d’abord : elles attendent depuis le plus longtemps.
            </p>
          </>
        )}
      </AdminCard>
    </AdminPage>
  );
}
