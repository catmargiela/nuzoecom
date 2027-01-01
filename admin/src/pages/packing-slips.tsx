import { Printer } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { ArchMark } from "../components/arch-mark";
import { Banner, Button, ErrorBanner, Loading } from "../components/ui";
import { formatDate, hasSlip, plural } from "../lib/format";
import { useLoad } from "../lib/hooks";
import type { Order } from "../lib/types";

/** Goes in the parcel: no price and no private note. */
function Slip({ order }: { readonly order: Order }) {
  return (
    <article className="slip">
      <header className="row between">
        <span className="brand"><ArchMark height={40} /><span className="brand-name">NUZO</span></span>
        <div className="right"><h1>Commande #{order.number}</h1><p className="muted">{formatDate(order.createdAt)}</p></div>
      </header>
      <section>
        <h2>Livraison</h2>
        <address>{order.customerName}<br />{order.shippingLine1}<br />{order.shippingLine2 && <>{order.shippingLine2}<br /></>}{order.shippingPostalCode} {order.shippingCity}<br />{order.shippingCountry}</address>
      </section>
      <table>
        <thead><tr><th>Article</th><th>Coloris</th><th className="right">Quantité</th></tr></thead>
        <tbody>{order.items.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.colorId}</td><td className="right strong">{item.quantity}</td></tr>)}</tbody>
      </table>
      <p className="muted">{plural(order.items.reduce((sum, item) => sum + item.quantity, 0), "article")}. Merci pour votre commande !</p>
    </article>
  );
}

export function PackingSlipsPage() {
  const [params] = useSearchParams();
  const { data: orders, error, reload } = useLoad<readonly Order[]>(`/orders/selection?${new URLSearchParams({ ids: params.get("ids") ?? "" })}`);
  // One may have been cancelled since it was selected.
  const data = orders?.filter((order) => hasSlip(order.status));
  const left = (orders?.length ?? 0) - (data?.length ?? 0);
  useEffect(() => { document.title = "Bons de préparation · NUZO"; }, []);
  return (
    <main className="slips">
      <div className="row between slips-bar">
        <strong>{data ? plural(data.length, "bon de préparation", "bons de préparation") : "Bons de préparation"}</strong>
        <Button variant="primary" disabled={!data?.length} onClick={() => window.print()}><Printer size={16} aria-hidden /> Imprimer</Button>
      </div>
      <ErrorBanner error={error} retry={reload} />
      {left > 0 && <div className="slips-bar"><Banner tone="warning">{plural(left, "commande annulée ou retournée n’a pas de bon", "commandes annulées ou retournées n’ont pas de bon")}.</Banner></div>}
      {data ? data.map((order) => <Slip key={order.id} order={order} />) : !error && <Loading />}
    </main>
  );
}
