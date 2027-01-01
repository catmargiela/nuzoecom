import { Link, useNavigate } from "react-router";
import { formatCents, formatDate, ORDER_STATUS, plural } from "../lib/format";
import type { OrderRow } from "../lib/types";
import { useCan } from "./access";
import { Badge } from "./ui";

export interface Selection {
  readonly picked: ReadonlySet<string>;
  readonly onChange: (picked: ReadonlySet<string>) => void;
}

/** On the customer's own page, the customer and the articles are left out. */
type Row = Pick<OrderRow, "id" | "number" | "status" | "totalCents" | "createdAt"> & Partial<Pick<OrderRow, "customerName" | "email" | "itemCount" | "refundedCents">> & { readonly note?: string | false };

const toggled = (picked: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set(picked.has(id) ? [...picked].filter((other) => other !== id) : [...picked, id]);

function OrderLine({ order, full, selection }: { readonly order: Row; readonly full: boolean; readonly selection: Selection | undefined }) {
  const navigate = useNavigate();
  const allowed = useCan()("orders");
  const path = `/orders/${order.id}`;
  const badge = <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>;
  return (
    <tr onClick={allowed ? () => void navigate(path) : undefined}>
      {selection && <td className="cell-check" onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={`Sélectionner la commande ${order.number}`} checked={selection.picked.has(order.id)} onChange={() => selection.onChange(toggled(selection.picked, order.id))} /></td>}
      <td className="nowrap">{allowed ? <Link to={path} onClick={(event) => event.stopPropagation()}><strong>#{order.number}</strong></Link> : <strong>#{order.number}</strong>}
        {order.note && <div className="small muted">{order.note}</div>}
        <div className="phone-only"><span className="small muted">{formatDate(order.createdAt)}</span>{badge}</div></td>
      <td className="muted nowrap wide-only">{formatDate(order.createdAt)}</td>
      {full && <td className="anywhere">{order.customerName}<div className="small muted wide-only">{order.email}</div></td>}
      <td className="wide-only">{badge}</td>
      {full && <td className="wide-only nowrap">{plural(order.itemCount ?? 0, "article")}</td>}
      <td className="right nowrap">{formatCents(order.totalCents)}{(order.refundedCents ?? 0) > 0 && <div className="small muted">− {formatCents(order.refundedCents ?? 0)}</div>}</td>
    </tr>
  );
}

/** On phones, the date and the status go under the number. */
export function OrdersTable({ orders, busy = false, selection }: { readonly orders: readonly Row[]; readonly busy?: boolean; readonly selection?: Selection }) {
  const all = orders.every((order) => selection?.picked.has(order.id));
  const allowed = useCan()("orders");
  const full = orders.some((order) => order.customerName !== undefined);
  return (
    <div className="table-wrap" aria-busy={busy}>
      <table className={allowed ? "table-links" : undefined}>
        <thead><tr>{selection && <th className="cell-check"><input type="checkbox" aria-label="Tout sélectionner" checked={all} onChange={() => selection.onChange(new Set(all ? [] : orders.map((order) => order.id)))} /></th>}<th>Commande</th><th className="wide-only">Date</th>{full && <th>Client</th>}<th className="wide-only">Statut</th>{full && <th className="wide-only">Articles</th>}<th className="right">Total</th></tr></thead>
        <tbody>{orders.map((order) => <OrderLine key={order.id} order={order} full={full} selection={selection} />)}</tbody>
      </table>
    </div>
  );
}
