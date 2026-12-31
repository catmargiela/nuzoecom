import { Download } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Badge, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { formatCents, formatDate, ORDER_STATUS, plural } from "../lib/format";
import type { OrderRow } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [
  { value: "", label: "Toutes" },
  { value: "paid", label: "À préparer" },
  { value: "processing", label: "À expédier" },
  { value: "shipped", label: "Expédiées" },
  { value: "delivered", label: "Livrées" },
  { value: "return_requested", label: "Retours demandés" },
  { value: "returned,cancelled", label: "À rembourser" },
  { value: "refunded", label: "Remboursées" },
] as const;

export function OrdersPage() {
  const navigate = useNavigate();
  const list = useList<OrderRow>("/orders", { q: "q", status: "status" });
  const status = list.get("status");
  const exportQuery = new URLSearchParams({ q: list.get("q"), status });
  return (
    <Page title="Commandes" actions={<a className="button button-secondary" href={`/api/admin/orders/export.csv?${exportQuery}`} download><Download size={16} aria-hidden /> Exporter</a>}>
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === status)?.value ?? ""} onChange={(value) => list.set("status", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Numéro, nom ou e-mail" />
        </div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title="Aucune commande">{status || list.get("q") ? "Essayez un autre filtre." : "Les commandes payées apparaîtront ici."}</EmptyState>
        ) : (
          <div className="table-wrap" aria-busy={list.loading}>
            <table className="table-links">
              <thead><tr><th>Commande</th><th>Date</th><th>Client</th><th>Statut</th><th>Articles</th><th className="right">Total</th></tr></thead>
              <tbody>
                {list.data.items.map((order) => (
                  <tr key={order.id} onClick={() => void navigate(`/orders/${order.id}`)}>
                    <td><Link to={`/orders/${order.id}`} onClick={(event) => event.stopPropagation()}><strong>#{order.number}</strong></Link></td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>{order.customerName}</td>
                    <td><Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge></td>
                    <td>{plural(order.itemCount, "article")}</td>
                    <td className="right">{formatCents(order.totalCents)}{order.refundedCents > 0 && <div className="small muted">− {formatCents(order.refundedCents)}</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
