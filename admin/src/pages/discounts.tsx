import { Link, useNavigate } from "react-router";
import { Badge, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { DISCOUNT_STATUS, discountValue } from "../lib/discount-draft";
import { plural } from "../lib/format";
import type { Discount, DiscountStatus } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [
  { value: "", label: "Toutes" }, { value: "active", label: "Actives" }, { value: "scheduled", label: "Programmées" },
  { value: "expired", label: "Expirées" }, { value: "used_up", label: "Épuisées" }, { value: "disabled", label: "Désactivées" },
] as const satisfies readonly { readonly value: DiscountStatus | ""; readonly label: string }[];

const uses = ({ usedCount, usageLimit }: Discount): string => (usageLimit === null ? plural(usedCount, "utilisation") : `${usedCount} sur ${usageLimit}`);

export function DiscountsPage() {
  const navigate = useNavigate();
  const list = useList<Discount>("/discounts", { q: "q", status: "status" });
  const tab = TABS.find(({ value }) => value === list.get("status"))?.value ?? "";
  const filtered = tab !== "" || list.get("q") !== "";
  return (
    <Page title="Réductions" actions={<Link className="button button-primary" to="/discounts/new">Créer une réduction</Link>}>
      <Card flush>
        <Tabs tabs={TABS} value={tab} onChange={(value) => list.set("status", value)} />
        <div className="toolbar"><SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Rechercher un code" /></div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title={filtered ? "Aucune réduction ne correspond" : "Aucune réduction"}>{!filtered && "Créez un code que vos clientes saisiront au moment de commander."}</EmptyState>
        ) : (
          <div className="table-wrap" aria-busy={list.loading}><table className="table-links">
            <thead><tr><th>Code</th><th>Statut</th><th className="wide-only">Réduction</th><th className="wide-only">Utilisations</th></tr></thead>
            <tbody>{list.data.items.map((discount) => {
              const status = DISCOUNT_STATUS[discount.status];
              return (
                <tr key={discount.id} onClick={() => void navigate(`/discounts/${discount.id}`)}>
                  <td className="anywhere"><Link to={`/discounts/${discount.id}`} onClick={(event) => event.stopPropagation()}><strong>{discount.code}</strong></Link><div className="small muted phone-only">{discountValue(discount)} · {uses(discount)}</div></td>
                  <td><Badge tone={status.tone}>{status.label}</Badge></td>
                  <td className="wide-only">{discountValue(discount)}</td>
                  <td className="wide-only">{uses(discount)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
