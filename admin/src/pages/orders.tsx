import { Download } from "lucide-react";
import { OrdersTable } from "../components/orders-table";
import { Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { plural } from "../lib/format";
import type { OrderRow } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [
  { value: "", label: "Toutes" },
  { value: "paid,processing", label: "En cours" },
  { value: "paid", label: "À préparer" },
  { value: "processing", label: "À expédier" },
  { value: "shipped", label: "Expédiées" },
  { value: "delivered", label: "Livrées" },
  { value: "return_requested", label: "Retours demandés" },
  { value: "returned,cancelled", label: "À rembourser" },
  { value: "refunded", label: "Remboursées" },
] as const;

export function OrdersPage() {
  const list = useList<OrderRow>("/orders", { q: "q", status: "status" });
  const status = list.get("status");
  const exportQuery = new URLSearchParams({ q: list.get("q"), status });
  return (
    <Page title="Commandes" subtitle={list.data && plural(list.data.total, "commande")} actions={<a className="button button-secondary" href={`/api/admin/orders/export.csv?${exportQuery}`} download><Download size={16} aria-hidden /> Exporter</a>}>
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === status)?.value ?? ""} onChange={(value) => list.set("status", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Numéro, nom ou e-mail" />
        </div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title="Aucune commande">{status || list.get("q") ? "Essayez un autre filtre." : "Les commandes payées apparaîtront ici."}</EmptyState>
        ) : (
          <OrdersTable orders={list.data.items} busy={list.loading} />
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
