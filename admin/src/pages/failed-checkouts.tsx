import { Banner, Card, EmptyState, ErrorBanner, Loading, Page, Pagination } from "../components/ui";
import { formatDate } from "../lib/format";
import type { FailedCheckout } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const REASONS: Readonly<Record<string, string>> = {
  missing_items: "Aucun article dans le paiement",
  missing_product_data: "Article non reconnu",
  missing_customer: "E-mail du client absent",
  missing_address: "Adresse de livraison incomplète",
  amount_mismatch: "Montants incohérents",
};

export function FailedCheckoutsPage() {
  const list = useList<FailedCheckout>("/failed-checkouts");
  return (
    <Page title="Paiements à vérifier" subtitle="Le client a payé, mais la commande n’a pas pu être créée">
      <ErrorBanner error={list.error} retry={list.reload} />
      {list.data && list.data.total > 0 && <Banner tone="warning">Retrouvez chaque paiement dans Stripe avec son identifiant, puis contactez le client ou remboursez-le.</Banner>}
      <Card flush>
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? <EmptyState title="Aucun paiement à vérifier" /> : (
          <div className="table-wrap"><table className="table-stack">
            <thead><tr><th>Date</th><th>Problème</th><th>Identifiant Stripe</th></tr></thead>
            <tbody>{list.data.items.map((item) => <tr key={item.stripeSessionId}><td>{formatDate(item.createdAt)}</td><td>{REASONS[item.reason] ?? item.reason}</td><td className="anywhere"><code>{item.stripeSessionId}</code></td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
