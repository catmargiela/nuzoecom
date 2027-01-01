import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { useCan } from "../components/access";
import { Change } from "../components/change";
import { useOverview } from "../components/layout";
import { Metrics, type Metric } from "../components/metrics";
import { OrdersTable } from "../components/orders-table";
import { SalesChart } from "../components/sales-chart";
import { Card, EmptyState, ErrorBanner, Loading, Page, RefreshError } from "../components/ui";
import { formatCents } from "../lib/format";
import { useLoad } from "../lib/hooks";
import { oldestWindow } from "../lib/oldest-window";
import type { List, OrderRow, Overview } from "../lib/types";

interface Task {
  readonly count: number;
  readonly label: string;
  readonly to: string;
}

const TO_PREPARE = "/orders?status=paid,processing";
const NEXT_ORDERS = 10;

const say = (count: number, one: string, many: string): string => (count > 1 ? many : one);

const tasksOf = (o: Overview): readonly Task[] => [
  { count: o.unsureRefunds, label: say(o.unsureRefunds, "remboursement sans réponse de Stripe", "remboursements sans réponse de Stripe"), to: "/orders" },
  { count: o.failedCheckouts, label: say(o.failedCheckouts, "paiement sans commande à vérifier", "paiements sans commande à vérifier"), to: "/failed-checkouts" },
  { count: o.openMessages, label: say(o.openMessages, "message à répondre", "messages à répondre"), to: "/messages?status=open" },
  { count: o.toPrepare, label: say(o.toPrepare, "commande à préparer", "commandes à préparer"), to: "/orders?status=paid" },
  { count: o.toShip, label: say(o.toShip, "commande à expédier", "commandes à expédier"), to: "/orders?status=processing" },
  { count: o.returns, label: say(o.returns, "demande de retour", "demandes de retour"), to: "/orders?status=return_requested" },
  { count: o.toRefund, label: say(o.toRefund, "commande annulée ou retournée à rembourser", "commandes annulées ou retournées à rembourser"), to: "/orders?status=returned,cancelled" },
  { count: o.lowStock, label: say(o.lowStock, "variante épuisée ou presque", "variantes épuisées ou presque"), to: "/inventory?low=3" },
  { count: o.failedEmails, label: say(o.failedEmails, "e-mail non envoyé", "e-mails non envoyés"), to: "/emails" },
].filter((task) => task.count > 0);

function Total({ path }: { readonly path: string }) {
  return useLoad<List<unknown>>(path).data?.total ?? "—";
}

const salesFigures = ({ days, previousCents, previousOrders }: Overview): readonly Metric[] => {
  const sales = days.reduce((sum, day) => sum + day.salesCents, 0);
  const orders = days.reduce((sum, day) => sum + day.orders, 0);
  return [
    { label: "Ventes du jour", value: formatCents(days.at(-1)?.salesCents ?? 0) },
    { label: "Ventes sur 30 jours", value: formatCents(sales), note: <Change now={sales} before={previousCents} days={30} />, to: "/analytics" },
    { label: "Commandes sur 30 jours", value: String(orders), note: <Change now={orders} before={previousOrders} days={30} />, to: "/analytics" },
    { label: "Panier moyen", value: orders > 0 ? formatCents(Math.round(sales / orders)) : "—" },
  ];
};

function KeyFigures({ overview }: { readonly overview: Overview }) {
  const allowed = useCan();
  const items: readonly Metric[] = [
    ...(allowed("analytics") ? salesFigures(overview) : []),
    ...(allowed("orders") ? [{ label: "En cours de livraison", value: <Total path="/orders?status=shipped&limit=1" />, to: "/orders?status=shipped" }] : []),
    ...(allowed("customers") ? [{ label: "Clients", value: <Total path="/customers?limit=1" />, to: "/customers" }] : []),
  ];
  return items.length > 0 ? <Metrics items={items} /> : null;
}

/** The oldest orders still to prepare. */
function NextOrders({ waiting }: { readonly waiting: number }) {
  const { limit, page } = oldestWindow(waiting, NEXT_ORDERS);
  const { data, error, reload } = useLoad<List<OrderRow>>(`/orders?status=paid,processing&limit=${limit}&page=${page}`);
  return (
    <Card title="Prochaines commandes à préparer" actions={waiting > 0 && <Link to={TO_PREPARE}>Tout voir</Link>} flush>
      <ErrorBanner error={error} retry={reload} />
      {!data ? !error && <Loading /> : data.items.length === 0 ? <EmptyState title="Rien à préparer">Les nouvelles commandes payées apparaîtront ici.</EmptyState> : <>
        <OrdersTable orders={data.items.slice(-NEXT_ORDERS).reverse()} />
        <p className="card-note small muted">Les plus anciennes d’abord : elles attendent depuis le plus longtemps.</p>
      </>}
    </Card>
  );
}

export function HomePage() {
  const { data, error, reload } = useOverview();
  const allowed = useCan();
  if (error && !data) return <Page title="Accueil"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Page title="Accueil"><Loading /></Page>;
  const tasks = tasksOf(data);
  return (
    <Page title="Accueil">
      <RefreshError error={error} retry={reload} />
      <KeyFigures overview={data} />
      <Card title="À faire" flush>
        {tasks.length === 0 ? <p className="card-note muted">Tout est à jour, rien ne vous attend.</p> : (
          <ul className="task-list">{tasks.map((task) => <li key={task.label}><Link to={task.to}><strong className="task-count">{task.count}</strong> <span>{task.label}</span> <ChevronRight size={16} aria-hidden /></Link></li>)}</ul>
        )}
      </Card>
      {allowed("analytics") && <Card title="Ventes des 30 derniers jours" actions={<Link to="/analytics">Voir les statistiques</Link>}>
        <SalesChart days={data.days} />
        <p className="chart-note small muted">Ventes nettes TTC, remboursements déduits.</p>
      </Card>}
      {allowed("orders") && <NextOrders waiting={data.toPrepare + data.toShip} />}
    </Page>
  );
}
