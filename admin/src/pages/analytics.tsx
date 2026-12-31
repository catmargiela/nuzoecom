import { Link, useSearchParams } from "react-router";
import { Change } from "../components/change";
import { SalesChart } from "../components/sales-chart";
import { Card, EmptyState, ErrorBanner, Loading, Page, Tabs, Thumbnail } from "../components/ui";
import { formatCents } from "../lib/format";
import { useLoad } from "../lib/hooks";
import type { Analytics } from "../lib/types";

const PERIODS = [
  { value: "7", label: "7 jours" },
  { value: "30", label: "30 jours" },
  { value: "90", label: "90 jours" },
] as const;

function TopProducts({ products }: { readonly products: Analytics["products"] }) {
  return (
    <Card title="Produits les plus vendus" flush>
      {products.length === 0 ? <EmptyState title="Aucune vente sur cette période" /> : (
        <div className="table-wrap"><table>
          <thead><tr><th className="cell-image"><span className="visually-hidden">Image</span></th><th>Produit</th><th className="right">Vendus</th><th className="right">Ventes</th></tr></thead>
          <tbody>{products.map((product) => (
            <tr key={product.productId ?? product.name}><td className="cell-image"><Thumbnail url={product.imageUrl} /></td>
              <td>{product.productId ? <Link to={`/products/${product.productId}`}>{product.name}</Link> : product.name}</td><td className="right">{product.quantity}</td><td className="right">{formatCents(product.salesCents)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>
  );
}

const average = (cents: number, orders: number): number => (orders > 0 ? Math.round(cents / orders) : 0);

function Report({ data }: { readonly data: Analytics }) {
  const days = data.days.length;
  const sales = data.days.reduce((sum, day) => sum + day.salesCents, 0);
  const orders = data.days.reduce((sum, day) => sum + day.orders, 0);
  return (
    <>
      <div className="tiles">
        <Card title="Ventes nettes"><p className="figure">{formatCents(sales)}</p><Change now={sales} before={data.previousCents} days={days} /></Card>
        <Card title="Commandes"><p className="figure">{orders}</p><Change now={orders} before={data.previousOrders} days={days} /></Card>
        <Card title="Panier moyen"><p className="figure">{orders > 0 ? formatCents(average(sales, orders)) : "—"}</p><Change now={average(sales, orders)} before={average(data.previousCents, data.previousOrders)} days={days} /></Card>
        <Card title="Remboursé"><p className="figure">{formatCents(data.refundedCents)}</p><span className="muted small">Déjà retiré des ventes nettes</span></Card>
      </div>
      <Card title="Ventes nettes par jour"><SalesChart key={days} days={data.days} /></Card>
      <div className="columns">
        <TopProducts products={data.products} />
        <Card title="Commandes par type de client">
          <dl className="totals"><dt>Nouveaux clients</dt><dd>{data.firstOrders}</dd><dt>Clients fidèles</dt><dd>{data.returningOrders}</dd></dl>
        </Card>
      </div>
    </>
  );
}

export function AnalyticsPage() {
  const [params, setParams] = useSearchParams();
  const period = PERIODS.find((item) => item.value === params.get("days"))?.value ?? "30";
  const { data, error, loading, reload } = useLoad<Analytics>(`/analytics?days=${period}`);
  return (
    <Page title="Statistiques" actions={<Tabs tabs={PERIODS} value={period} onChange={(value) => setParams({ days: value }, { replace: true })} />}>
      <ErrorBanner error={error} retry={reload} />
      {data ? <div className="stack report" aria-busy={loading}><Report data={data} /></div> : !error && <Loading />}
    </Page>
  );
}
