import { Printer } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { AreaLink, useCan } from "../components/access";
import { CopyButton } from "../components/copy-button";
import { RefundDialog, StatusDialog, statusText } from "../components/order-actions";
import { NoteCard } from "../components/note-card";
import { OrderRefunds } from "../components/order-refunds";
import { useSession } from "../components/session";
import { Badge, Button, Card, ErrorBanner, Loading, Page, RefreshError, Thumbnail } from "../components/ui";
import { api } from "../lib/api";
import { customerPath, formatCents, formatDate, hasSlip, ORDER_STATUS } from "../lib/format";
import { useLoad } from "../lib/hooks";
import type { Order, OrderStatus } from "../lib/types";

function Items({ order }: { readonly order: Order }) {
  const refunded = order.totalCents - order.refundableCents;
  return (
    <Card title="Articles" flush>
      <ul className="plain-list line-items line-items-flush">
        {order.items.map((item) => (
          <li key={item.id}><Thumbnail url={item.imageUrl} /><div className="grow"><strong>{item.name}</strong><div className="small muted">{item.colorId}</div></div>
            <span className="muted">{formatCents(item.unitCents)} × {item.quantity}</span><span className="amount">{formatCents(item.unitCents * item.quantity)}</span></li>
        ))}
      </ul>
      <dl className="totals totals-flush">
        <dt>Sous-total</dt><dd>{formatCents(order.subtotalCents)}</dd>
        {order.discountCode && <><dt className="anywhere">Code {order.discountCode}</dt><dd>{order.discountCents > 0 ? `− ${formatCents(order.discountCents)}` : "Livraison offerte"}</dd></>}
        <dt>Livraison</dt><dd>{order.shippingCents === 0 ? "Offerte" : formatCents(order.shippingCents)}</dd>
        <dt className="strong">Total payé</dt><dd className="strong">{formatCents(order.totalCents)}</dd>
        {refunded > 0 && <><dt>Remboursé ou en cours</dt><dd>− {formatCents(refunded)}</dd></>}
      </dl>
    </Card>
  );
}

function Timeline({ order }: { readonly order: Order }) {
  return (
    <Card title="Historique">
      <ol className="timeline">
        {[...order.events].reverse().map((event) => (
          <li key={event.id}><strong>{event.status === "paid" ? "Commande payée" : ORDER_STATUS[event.status].label}</strong>
            {event.note && <p>« {event.note} »</p>}
            <div className="small muted">{formatDate(event.createdAt)}{event.staffEmail && ` · ${event.staffEmail}`}</div></li>
        ))}
      </ol>
    </Card>
  );
}

function Customer({ order }: { readonly order: Order }) {
  const address = [order.customerName, order.shippingLine1, order.shippingLine2, `${order.shippingPostalCode} ${order.shippingCity}`, order.shippingCountry].filter(Boolean).join("\n");
  return (
    <Card title="Client">
      <p className="prose"><AreaLink area="customers" to={customerPath(order.accountEmail ?? order.email.toLowerCase())}>{order.customerName}</AreaLink><br /><a href={`mailto:${order.email}`}>{order.email}</a>{order.phone && <><br /><a href={`tel:${order.phone}`}>{order.phone}</a></>}</p>
      <div className="row between card-subhead"><h3>Adresse de livraison</h3><CopyButton text={address} what="l’adresse de livraison" /></div>
      <address>{order.customerName}<br />{order.shippingLine1}<br />{order.shippingLine2 && <>{order.shippingLine2}<br /></>}{order.shippingPostalCode} {order.shippingCity}<br />{order.shippingCountry}</address>
      {order.trackingNumber && <><h3>Suivi</h3><p>{order.trackingNumber}{order.carrier && ` (${order.carrier})`}</p></>}
      {order.paymentIntentId && <><h3>Paiement Stripe</h3><p className="small muted anywhere">{order.paymentIntentId}</p></>}
    </Card>
  );
}

function OrderView({ order, loading, reload, replace }: { readonly order: Order; readonly loading: boolean; readonly reload: () => void; readonly replace: (order: Order) => void }) {
  const { notify } = useSession();
  const allowed = useCan();
  const [dialog, setDialog] = useState<OrderStatus | "refund">();
  const done = (message: string) => { setDialog(undefined); notify(message); reload(); };
  const saveNote = async (note: string) => {
    replace(await api<Order>(`/orders/${order.id}/note`, { method: "PUT", body: { note } }));
    notify("Note enregistrée");
  };
  const status = ORDER_STATUS[order.status];
  const [main, ...others] = order.nextStatuses;
  return (
    <Page narrow title={`Commande #${order.number}`} back="/orders" badge={<Badge tone={status.tone}>{status.label}</Badge>} subtitle={formatDate(order.createdAt)} actions={<>
      {hasSlip(order.status) && <a className="button button-secondary" href={`/orders/print?ids=${order.id}`} target="_blank" rel="noreferrer"><Printer size={16} aria-hidden /> Bon de préparation<span className="visually-hidden"> (nouvel onglet)</span></a>}
      {allowed("refunds") && order.refundableCents > 0 && order.paymentIntentId && <Button disabled={loading} onClick={() => setDialog("refund")}>Rembourser</Button>}
      {others.map((to) => <Button key={to} disabled={loading} onClick={() => setDialog(to)}>{statusText(order.status, to).button}</Button>)}
      {main && <Button variant="primary" disabled={loading} onClick={() => setDialog(main)}>{statusText(order.status, main).button}</Button>}
    </>}>
      <div className="columns">
        <div className="stack"><Items order={order} /><OrderRefunds orderId={order.id} refunds={order.refunds} onChange={reload} /><Timeline order={order} /></div>
        <div className="stack"><NoteCard key={order.id} saved={order.adminNote ?? ""} onSave={saveNote} /><Customer order={order} /></div>
      </div>
      {dialog === "refund" && <RefundDialog order={order} onClose={() => setDialog(undefined)} onDone={done} />}
      {dialog && dialog !== "refund" && <StatusDialog order={order} to={dialog} onClose={() => setDialog(undefined)} onDone={done} />}
    </Page>
  );
}

export function OrderPage() {
  const { id = "" } = useParams();
  const { data, error, loading, reload, replace } = useLoad<Order>(`/orders/${encodeURIComponent(id)}`);
  if (error && !data) return <Page title="Commande" back="/orders"><ErrorBanner error={error} retry={reload} /></Page>;
  return data ? <><RefreshError error={error} retry={reload} /><OrderView order={data} loading={loading} reload={reload} replace={replace} /></> : <Loading />;
}
