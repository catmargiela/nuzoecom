import { Search } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { customerPath, formatCents, ORDER_STATUS, plural } from "../lib/format";
import { useLoad, useSettled } from "../lib/hooks";
import type { CustomerRow, List, OrderRow, ProductRow } from "../lib/types";
import { useCan } from "./access";
import { CloseButton, ErrorBanner, SearchBox } from "./ui";

const SEARCHED = [{ area: "orders", label: "Commande" }, { area: "products", label: "Produit" }, { area: "customers", label: "Client" }] as const;

/** Results shown per kind; the lists have the rest. */
const SHOWN = 5;

interface GroupProps<T> {
  readonly title: string;
  readonly path: string;
  readonly term: string;
  readonly row: (item: T) => { readonly key: string; readonly to: string; readonly label: string; readonly detail: ReactNode };
  readonly onPick: () => void;
}

function Group<T>({ title, path, term, row, onPick }: GroupProps<T>) {
  const load = useLoad<List<T>>(`${path}?${new URLSearchParams({ q: term, limit: String(SHOWN) })}`);
  const { error, loading, reload } = load;
  // Never the results of the former search.
  const data = loading ? undefined : load.data;
  return (
    <section>
      <h3>{title}</h3>
      <ErrorBanner error={error} retry={reload} />
      <p className="small muted" role="status">{loading ? "Recherche…" : data?.total === 0 ? "Aucun résultat" : data && <span className="visually-hidden">{plural(data.total, "résultat")}</span>}</p>
      <ul className="plain-list">
        {data?.items.map(row).map(({ key, to, label, detail }) => <li key={key}><Link className="search-result" to={to} onClick={onPick}><strong className="anywhere">{label}</strong><span className="small muted">{detail}</span></Link></li>)}
      </ul>
      {data && data.total > SHOWN && <Link className="small" to={`${path}?${new URLSearchParams({ q: term })}`} onClick={onPick}>Voir les {data.total} résultats</Link>}
    </section>
  );
}

function SearchDialog({ onClose }: { readonly onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const allowed = useCan();
  const term = useSettled(text.trim());
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector("input")?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className="modal search-everywhere" aria-label="Rechercher" onClose={() => { if (!ref.current?.open) onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="row search-everywhere-bar"><SearchBox value={text} onChange={setText} placeholder={SEARCHED.filter(({ area }) => allowed(area)).map(({ label }) => label).join(", ")} /><CloseButton label="Fermer" onClick={onClose} /></div>
      {term && <div className="modal-body stack">
        {allowed("orders") && <Group<OrderRow> title="Commandes" path="/orders" term={term} onPick={onClose} row={(order) => ({ key: order.id, to: `/orders/${order.id}`, label: `#${order.number} · ${order.customerName}`, detail: `${ORDER_STATUS[order.status].label} · ${formatCents(order.totalCents)}` })} />}
        {allowed("products") && <Group<ProductRow> title="Produits" path="/products" term={term} onPick={onClose} row={(product) => ({ key: product.id, to: `/products/${product.id}`, label: product.title, detail: formatCents(product.minPriceCents) })} />}
        {allowed("customers") && <Group<CustomerRow> title="Clients" path="/customers" term={term} onPick={onClose} row={(customer) => ({ key: customer.email, to: customerPath(customer.email), label: customer.name || customer.email, detail: customer.name ? customer.email : "" })} />}
      </div>}
    </dialog>
  );
}

/** The top bar's search. Ctrl+K or ⌘K opens it from anywhere, unless a dialog is already open. */
export function SearchEverywhere() {
  const [open, setOpen] = useState(false);
  const allowed = useCan();
  const useful = SEARCHED.some(({ area }) => allowed(area));
  useEffect(() => {
    if (!useful) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!document.querySelector("dialog[open]")) setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [useful]);
  if (!useful) return null;
  return (
    <>
      <button type="button" className="topbar-search" aria-label="Rechercher" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={() => setOpen(true)}><Search size={18} aria-hidden /><span className="wide-only">Rechercher</span></button>
      {open && <SearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}
