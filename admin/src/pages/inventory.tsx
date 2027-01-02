import { useState } from "react";
import { Link } from "react-router";
import { ExportButton } from "../components/export-button";
import { ImportButton } from "../components/import-button";
import { useSession } from "../components/session";
import { Banner, Button, Card, EmptyState, ErrorBanner, Loading, Modal, Page, Pagination, SearchBox, Select, Tabs, TextField } from "../components/ui";
import { api, isUnsure } from "../lib/api";
import { formatDate, parseCount } from "../lib/format";
import { useAction, useLoad } from "../lib/hooks";
import type { Adjustment, InventoryRow, List } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const REASONS = [
  { value: "correction", label: "Correction" }, { value: "count", label: "Inventaire" }, { value: "received", label: "Réception de stock" },
  { value: "return_restock", label: "Retour remis en stock" }, { value: "damaged", label: "Abîmé" }, { value: "theft_or_loss", label: "Vol ou perte" }, { value: "promotion", label: "Promotion ou don" },
] as const;
const MODES = [{ value: "delta", label: "Ajouter ou retirer" }, { value: "set", label: "Fixer à" }] as const;
const TABS = [{ value: "", label: "Tout" }, { value: "3", label: "Stock bas" }] as const;

/** Stock movements recorded by the program itself, next to the reasons above. */
const AUTOMATIC: Readonly<Record<string, string>> = { initial: "Stock de départ", order_sold: "Vente", order_cancelled: "Commande annulée", order_returned: "Retour de commande" };
const reasonLabel = (reason: string): string => REASONS.find((item) => item.value === reason)?.label ?? AUTOMATIC[reason] ?? reason;
const nameOf = (row: InventoryRow): string => [row.productTitle, row.optionValues.join(" / ")].filter(Boolean).join(" · ");

function AdjustDialog({ row, onClose, onDone }: { readonly row: InventoryRow; readonly onClose: () => void; readonly onDone: (message: string) => void }) {
  const [mode, setMode] = useState<(typeof MODES)[number]["value"]>("delta");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState<(typeof REASONS)[number]["value"]>("correction");
  const [note, setNote] = useState("");
  const action = useAction();
  const history = useLoad<List<Adjustment>>(`/inventory/${row.variantId}/adjustments?limit=10`);
  const unsure = isUnsure(action.error);
  const value = parseCount(quantity);
  const { fields = {} } = action.error ?? {};
  const submit = async () => {
    if (await action.run(() => api("/inventory/adjustments", { method: "POST", body: { variantId: row.variantId, mode, quantity: value, reason, note } }))) onDone("Stock mis à jour");
    else history.reload();
  };
  const close = () => { if (unsure) onDone("Stock actualisé"); else onClose(); };
  return (
    <Modal title={nameOf(row)} busy={action.pending} onClose={close} onSubmit={() => void submit()} footer={<><Button disabled={action.pending} onClick={close}>{unsure ? "Fermer" : "Annuler"}</Button>{!unsure && <Button type="submit" variant="primary" pending={action.pending} disabled={value === null}>Enregistrer</Button>}</>}>
      {unsure ? <Banner tone="warning" title="On ne sait pas si ce mouvement a été enregistré">Regardez les derniers mouvements ci-dessous avant de recommencer.</Banner> : <ErrorBanner error={action.error} />}
      <p>Stock actuel : <strong>{row.stock}</strong>{value !== null && <> → <strong>{mode === "set" ? value : row.stock + value}</strong></>}</p>
      <div className="form-grid">
        <Select label="Action" options={MODES} value={mode} onChange={setMode} />
        <TextField label="Quantité" inputMode="numeric" value={quantity} error={fields.quantity} help={mode === "delta" ? "Négative pour retirer." : undefined} onChange={setQuantity} />
        <Select label="Motif" options={REASONS} value={reason} onChange={setReason} />
        <TextField label="Note" maxLength={500} value={note} error={fields.note} onChange={setNote} />
      </div>
      <h3>Derniers mouvements</h3>
      <ErrorBanner error={history.error} retry={history.reload} />
      {history.data?.items.length === 0 && <p className="muted">Aucun mouvement.</p>}
      <ul className="plain-list history">{history.data?.items.map((item) => <li key={item.id}><strong>{item.delta > 0 ? `+${item.delta}` : item.delta}</strong> → {item.stockAfter} · {reasonLabel(item.reason)}{item.note && ` · ${item.note}`}<div className="small muted">{formatDate(item.createdAt)} · {item.staffEmail}</div></li>)}</ul>
    </Modal>
  );
}

function StockImport({ onDone }: { readonly onDone: () => void }) {
  const [reason, setReason] = useState<(typeof REASONS)[number]["value"]>("count");
  return (
    <ImportButton title="Importer le stock" path="/inventory/import" fields={{ reason }} onDone={onDone} options={<Select label="Motif" options={REASONS} value={reason} onChange={setReason} />}>
      <p>Exportez le stock, remplissez la colonne « Nouveau stock », puis choisissez le fichier. Les lignes laissées vides ne changent pas.</p>
    </ImportButton>
  );
}

export function InventoryPage() {
  const { notify } = useSession();
  const exporting = useAction();
  const list = useList<InventoryRow>("/inventory", { q: "q", low: "maxStock" });
  const [open, setOpen] = useState<InventoryRow>();
  const exportQuery = new URLSearchParams({ q: list.get("q"), maxStock: list.get("low") });
  return (
    <Page title="Stock" actions={<><ExportButton path={`/inventory/export.csv?${exportQuery}`} fileName="stock.csv" action={exporting} /><StockImport onDone={list.reload} /></>}>
      <ErrorBanner error={exporting.error} />
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={list.get("low") ? "3" : ""} onChange={(value) => list.set("low", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Produit ou SKU" />
        </div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? <EmptyState title={list.get("low") ? "Aucun stock bas" : "Aucune variante"} /> : (
          <div className="table-wrap" aria-busy={list.loading}><table>
            <thead><tr><th>Produit</th><th className="wide-only">Variante</th><th className="wide-only">SKU</th><th className="right">En stock</th><th><span className="visually-hidden">Modifier</span></th></tr></thead>
            <tbody>{list.data.items.map((row) => (
              <tr key={row.variantId}>
                <td><Link to={`/products/${row.productId}`}><strong>{row.productTitle}</strong></Link>
                  <div className="phone-only">{row.optionValues.join(" / ")}{row.sku && <div className="small muted anywhere">{row.sku}</div>}</div></td>
                <td className="wide-only">{row.optionValues.join(" / ") || "—"}</td><td className="wide-only">{row.sku ?? "—"}</td>
                <td className="right nowrap">{row.trackInventory ? <span className={row.stock <= 0 ? "critical-text" : undefined}>{row.stock}</span> : <span className="muted">Non suivi</span>}</td>
                <td className="right"><Button variant="plain" onClick={() => setOpen(row)} aria-label={`Modifier le stock de ${nameOf(row)}`}>Modifier</Button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
      {open && <AdjustDialog row={open} onClose={() => setOpen(undefined)} onDone={(message) => { setOpen(undefined); notify(message); list.reload(); }} />}
    </Page>
  );
}
