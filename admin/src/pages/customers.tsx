import { Link, useNavigate } from "react-router";
import { ExportButton } from "../components/export-button";
import { Badge, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { customerPath, formatCents, formatDate, plural } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { CustomerRow } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [
  { value: "", label: "Tous" },
  { value: "returning", label: "Fidèles" },
  { value: "never", label: "Jamais commandé" },
  { value: "account", label: "Avec un compte" },
  { value: "guest", label: "Sans compte" },
] as const;

export function CustomersPage() {
  const navigate = useNavigate();
  const exporting = useAction();
  const list = useList<CustomerRow>("/customers", { q: "q", segment: "segment" });
  const segment = list.get("segment");
  const exportQuery = new URLSearchParams({ q: list.get("q"), segment });
  return (
    <Page title="Clients" subtitle={list.data && plural(list.data.total, "client")} actions={<ExportButton path={`/customers/export.csv?${exportQuery}`} fileName="clients.csv" action={exporting} />}>
      <ErrorBanner error={exporting.error} />
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === segment)?.value ?? ""} onChange={(value) => list.set("segment", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Nom ou e-mail" />
        </div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title="Aucun client">{segment || list.get("q") ? "Essayez un autre filtre." : "Les personnes qui s’inscrivent ou commandent apparaîtront ici."}</EmptyState>
        ) : (
          <div className="table-wrap" aria-busy={list.loading}>
            <table className="table-links">
              <thead><tr><th>Client</th><th className="wide-only">Compte</th><th className="wide-only">Dernière activité</th><th className="wide-only right">Commandes</th><th className="right">Dépensé</th></tr></thead>
              <tbody>
                {list.data.items.map((customer) => (
                  <tr key={customer.email} onClick={() => void navigate(customerPath(customer.email))}>
                    <td className="anywhere"><Link to={customerPath(customer.email)} onClick={(event) => event.stopPropagation()}><strong>{customer.name || customer.email}</strong></Link>{customer.name && <div className="small muted">{customer.email}</div>}</td>
                    <td className="wide-only">{customer.hasAccount ? <Badge tone="success">Avec compte</Badge> : <Badge tone="neutral">Sans compte</Badge>}</td>
                    <td className="wide-only muted nowrap">{formatDate(customer.lastSeen)}</td>
                    <td className="wide-only right">{customer.orderCount}</td>
                    <td className="right">{formatCents(customer.spentCents)}</td>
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
