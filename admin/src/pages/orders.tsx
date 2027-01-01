import { Printer } from "lucide-react";
import { useRef, useState } from "react";
import { ExportButton } from "../components/export-button";
import { OrdersTable } from "../components/orders-table";
import { useSession } from "../components/session";
import { Button, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { api } from "../lib/api";
import { hasSlip, plural } from "../lib/format";
import { useAction } from "../lib/hooks";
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
  const { notify } = useSession();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const preparing = useAction();
  const exporting = useAction();
  // Only what is on screen: a filter must never leave hidden orders selected.
  const selected = (list.data?.items ?? []).filter((order) => picked.has(order.id));
  const waiting = selected.filter((order) => order.status === "paid");
  const toSend = selected.filter((order) => hasSlip(order.status));
  const results = useRef<HTMLDivElement>(null);
  const prepare = async () => {
    const done = await preparing.run(async () => {
      const { changed } = await api<{ readonly changed: number }>("/orders/prepare", { method: "POST", body: { ids: waiting.map((order) => order.id) } });
      notify(changed === waiting.length ? plural(changed, "commande en préparation", "commandes en préparation") : `${changed} sur ${waiting.length} en préparation : les autres avaient déjà changé`);
    });
    if (done) {
      setPicked(new Set());
      // The button just used is gone.
      results.current?.focus();
    }
    // Even after an error: some may have moved.
    list.reload();
  };
  const exportQuery = new URLSearchParams({ q: list.get("q"), status });
  return (
    <Page title="Commandes" subtitle={list.data && plural(list.data.total, "commande")} actions={<ExportButton path={`/orders/export.csv?${exportQuery}`} fileName="commandes.csv" action={exporting} />}>
      <ErrorBanner error={preparing.error ?? exporting.error} />
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === status)?.value ?? ""} onChange={(value) => list.set("status", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Numéro, nom ou e-mail" />
        </div>
        {selected.length > 0 && (
          <div className="bulk-bar row wrap"><strong>{plural(selected.length, "sélectionnée")}</strong>
            {waiting.length > 0 && <Button pending={preparing.pending} onClick={() => void prepare()}>Commencer la préparation{waiting.length < selected.length && ` (${waiting.length})`}</Button>}
            {toSend.length > 0 && <a className="button button-secondary" href={`/orders/print?ids=${toSend.map((order) => order.id).join(",")}`} target="_blank" rel="noreferrer"><Printer size={16} aria-hidden /> Imprimer les bons{toSend.length < selected.length && ` (${toSend.length})`}<span className="visually-hidden"> (nouvel onglet)</span></a>}</div>
        )}
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title="Aucune commande">{status || list.get("q") ? "Essayez un autre filtre." : "Les commandes payées apparaîtront ici."}</EmptyState>
        ) : (
          <div ref={results} tabIndex={-1} role="group" aria-label="Liste des commandes"><OrdersTable orders={list.data.items} busy={list.loading} selection={{ picked, onChange: setPicked }} /></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
