import { Link, useNavigate } from "react-router";
import { CatalogNotice } from "../components/catalog-notice";
import { Badge, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Thumbnail } from "../components/ui";
import { plural } from "../lib/format";
import type { Collection } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

export function CollectionsPage() {
  const navigate = useNavigate();
  const list = useList<Collection>("/collections", { q: "q" });
  return (
    <Page title="Collections" actions={<Link className="button button-primary" to="/collections/new">Créer une collection</Link>}>
      <CatalogNotice />
      <Card flush>
        <div className="toolbar"><SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Rechercher une collection" /></div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? <EmptyState title="Aucune collection" /> : (
          <div className="table-wrap" aria-busy={list.loading}><table className="table-links">
            <thead><tr><th colSpan={2}>Titre</th><th>Visibilité</th><th className="wide-only">Produits</th></tr></thead>
            <tbody>{list.data.items.map((collection) => (
              <tr key={collection.id} onClick={() => void navigate(`/collections/${collection.id}`)}>
                <td className="cell-image"><Thumbnail url={collection.imageUrl} /></td>
                <td><Link to={`/collections/${collection.id}`} onClick={(event) => event.stopPropagation()}><strong>{collection.title}</strong></Link><div className="small muted phone-only">{plural(collection.productCount, "produit")}</div></td>
                <td><Badge tone={collection.published ? "success" : "neutral"}>{collection.published ? "Visible" : "Masquée"}</Badge></td>
                <td className="wide-only">{plural(collection.productCount, "produit")}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
