import { useSearchParams } from "react-router";
import { AreaLink } from "../components/access";
import { Change } from "../components/change";
import { Metrics } from "../components/metrics";
import { SalesChart } from "../components/sales-chart";
import { Card, EmptyState, ErrorBanner, Loading, Page, Tabs, Thumbnail } from "../components/ui";
import { formatCents, plural } from "../lib/format";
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
          <thead><tr><th className="cell-image"><span className="visually-hidden">Image</span></th><th>Produit</th><th className="right wide-only">Vendus</th><th className="right">Ventes</th></tr></thead>
          <tbody>{products.map((product) => (
            <tr key={product.productId ?? product.name}><td className="cell-image"><Thumbnail url={product.imageUrl} /></td>
              <td>{product.productId ? <AreaLink area="products" to={`/products/${product.productId}`}>{product.name}</AreaLink> : product.name}<div className="small muted phone-only">{plural(product.quantity, "vendu")}</div></td>
              <td className="right wide-only">{product.quantity}</td><td className="right nowrap">{formatCents(product.salesCents)}</td></tr>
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
      <Metrics items={[
        { label: "Ventes nettes", value: formatCents(sales), note: <Change now={sales} before={data.previousCents} days={days} /> },
        { label: "Commandes", value: String(orders), note: <Change now={orders} before={data.previousOrders} days={days} /> },
        { label: "Panier moyen", value: orders > 0 ? formatCents(average(sales, orders)) : "—", note: <Change now={average(sales, orders)} before={average(data.previousCents, data.previousOrders)} days={days} /> },
        { label: "Remboursé", value: formatCents(data.refundedCents), note: <span className="muted small">Déjà retiré des ventes nettes</span> },
      ]} />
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
