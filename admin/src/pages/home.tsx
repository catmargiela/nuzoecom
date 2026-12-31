import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Change } from "../components/change";
import { SalesChart } from "../components/sales-chart";
import { useSession } from "../components/session";
import { Card, EmptyState, ErrorBanner, Loading, Page, RefreshError } from "../components/ui";
import { formatCents, plural } from "../lib/format";
import { useLoad } from "../lib/hooks";
import type { Overview } from "../lib/types";

interface Task {
  readonly count: number;
  readonly label: string;
  readonly to: string;
}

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

export function HomePage() {
  const { user } = useSession();
  const { data, error, reload } = useLoad<Overview>("/overview");
  if (error && !data) return <Page title="Accueil"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Loading />;
  const sales = data.days.reduce((sum, day) => sum + day.salesCents, 0);
  const orders = data.days.reduce((sum, day) => sum + day.orders, 0);
  const tasks = tasksOf(data);
  return (
    <Page title={`Bonjour ${user.name}`} subtitle="Votre boutique sur les 30 derniers jours">
      <RefreshError error={error} retry={reload} />
      <div className="tiles">
        <Card title="Ventes nettes"><p className="figure">{formatCents(sales)}</p><Change now={sales} before={data.previousCents} days={30} /></Card>
        <Card title="Commandes"><p className="figure">{orders}</p><Change now={orders} before={data.previousOrders} days={30} /></Card>
        <Card title="Panier moyen"><p className="figure">{orders > 0 ? formatCents(Math.round(sales / orders)) : "—"}</p><span className="muted small">{plural(orders, "commande")}</span></Card>
      </div>
      <Card title="Ventes nettes par jour" actions={<Link to="/analytics">Voir les statistiques</Link>}><SalesChart days={data.days} /></Card>
      <Card title="À traiter" flush>
        {tasks.length === 0 ? <EmptyState title="Tout est à jour" /> : (
          <ul className="task-list">{tasks.map((task) => <li key={task.label}><Link to={task.to}><strong>{task.count}</strong> <span>{task.label}</span> <ChevronRight size={16} aria-hidden /></Link></li>)}</ul>
        )}
      </Card>
    </Page>
  );
}
