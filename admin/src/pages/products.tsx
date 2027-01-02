import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ExportButton } from "../components/export-button";
import { ImportButton } from "../components/import-button";
import { useSession } from "../components/session";
import { Badge, Button, Card, EmptyState, ErrorBanner, Loading, Modal, Page, Pagination, SearchBox, Select, Tabs, Thumbnail } from "../components/ui";
import { api } from "../lib/api";
import { formatCents, plural, PRODUCT_STATUS } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { ProductRow } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [{ value: "", label: "Tous" }, { value: "active", label: "Actifs" }, { value: "draft", label: "Brouillons" }, { value: "archived", label: "Archivés" }] as const;
const SORTS = [{ value: "", label: "Modifiés récemment" }, { value: "title", label: "Nom, A → Z" }, { value: "stock", label: "Stock le plus bas" }, { value: "created", label: "Ajoutés récemment" }] as const;
const BULK = [{ action: "activate", label: "Activer" }, { action: "draft", label: "Passer en brouillon" }, { action: "archive", label: "Archiver" }] as const;

function StockCell({ product }: { readonly product: ProductRow }) {
  if (!product.tracksStock) return <span className="muted">Non suivi</span>;
  return <span className={product.stock <= 0 ? "critical-text" : undefined}>{product.stock} en stock{product.variantCount > 1 && ` (${plural(product.variantCount, "variante")})`}</span>;
}

export function ProductsPage() {
  const navigate = useNavigate();
  const { notify } = useSession();
  const list = useList<ProductRow>("/products", { q: "q", status: "status", sort: "sort" });
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const bulk = useAction();
  const exporting = useAction();
  const exportQuery = new URLSearchParams({ q: list.get("q"), status: list.get("status"), sort: list.get("sort") });
  const rows = list.data?.items ?? [];
  // Only what is on screen: a filter must never leave hidden products selected.
  const selected = rows.filter((row) => picked.has(row.id)).map((row) => row.id);
  const allSelected = rows.length > 0 && selected.length === rows.length;
  const toggle = (id: string) => setPicked((current) => (current.has(id) ? new Set([...current].filter((other) => other !== id)) : new Set([...current, id])));
  const run = async (action: string) => {
    const done = await bulk.run(async () => {
      const { changed } = await api<{ readonly changed: number }>("/products/bulk", { method: "POST", body: { ids: selected, action } });
      notify(action === "delete" ? plural(changed, "produit supprimé", "produits supprimés") : plural(changed, "produit modifié", "produits modifiés"));
    });
    setDeleting(false);
    if (done) { setPicked(new Set()); list.reload(); }
  };
  return (
    <Page title="Produits" actions={<>
      <ExportButton path={`/products/export.csv?${exportQuery}`} fileName="produits.csv" action={exporting} />
      <ImportButton title="Importer des produits" path="/products/import" onDone={list.reload}>
        <p>Partez du fichier donné par « Exporter » : une ligne par variante, les textes du produit sur sa première ligne. Un identifiant nouveau crée un produit, sans photo.</p>
        <p className="muted small">L’import ne supprime ni produit, ni variante, ni photo. Une cellule vidée efface le texte correspondant ; une colonne absente ne change rien.</p>
      </ImportButton>
      <Link className="button button-primary" to="/products/new">Ajouter un produit</Link>
    </>}>
      <ErrorBanner error={exporting.error} />
      <ErrorBanner error={bulk.error} />
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === list.get("status"))?.value ?? ""} onChange={(value) => list.set("status", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Rechercher un produit" />
          <Select label="Trier" hideLabel options={SORTS} value={SORTS.find((sort) => sort.value === list.get("sort"))?.value ?? ""} onChange={(value) => list.set("sort", value)} />
        </div>
        {selected.length > 0 && (
          <div className="bulk-bar row wrap"><strong>{plural(selected.length, "sélectionné")}</strong>
            {BULK.map(({ action, label }) => <Button key={action} pending={bulk.pending} onClick={() => void run(action)}>{label}</Button>)}
            <Button variant="critical" pending={bulk.pending} onClick={() => setDeleting(true)}>Supprimer</Button></div>
        )}
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : rows.length === 0 ? <EmptyState title="Aucun produit" /> : (
          <div className="table-wrap" aria-busy={list.loading}><table className="table-links">
            <thead><tr>
              <th className="cell-check"><input type="checkbox" aria-label="Tout sélectionner" checked={allSelected} onChange={() => setPicked(allSelected ? new Set() : new Set(rows.map((row) => row.id)))} /></th>
              <th colSpan={2}>Produit</th><th className="wide-only">Statut</th><th className="wide-only">Stock</th><th className="wide-only">Type</th><th className="right">Prix</th></tr></thead>
            <tbody>{rows.map((product) => (
              <tr key={product.id} onClick={() => void navigate(`/products/${product.id}`)}>
                <td className="cell-check" onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={`Sélectionner ${product.title}`} checked={picked.has(product.id)} onChange={() => toggle(product.id)} /></td>
                <td className="cell-image"><Thumbnail url={product.imageUrl} /></td>
                <td><Link to={`/products/${product.id}`} onClick={(event) => event.stopPropagation()}><strong>{product.title}</strong></Link><div className="small phone-only"><StockCell product={product} /><Badge tone={PRODUCT_STATUS[product.status].tone}>{PRODUCT_STATUS[product.status].label}</Badge></div></td>
                <td className="wide-only"><Badge tone={PRODUCT_STATUS[product.status].tone}>{PRODUCT_STATUS[product.status].label}</Badge></td>
                <td className="wide-only"><StockCell product={product} /></td><td className="wide-only">{product.productType}</td>
                <td className="right nowrap">{product.variantCount > 1 && "dès "}{formatCents(product.minPriceCents)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
      {deleting && (
        <Modal title={`Supprimer ${plural(selected.length, "produit")} ?`} busy={bulk.pending} onClose={() => setDeleting(false)} footer={<><Button disabled={bulk.pending} onClick={() => setDeleting(false)}>Retour</Button><Button variant="critical" pending={bulk.pending} onClick={() => void run("delete")}>Supprimer</Button></>}>
          <p>La suppression est définitive. Pour le retirer de la vente en le gardant, choisissez plutôt « Archiver ».</p>
        </Modal>
      )}
    </Page>
  );
}
