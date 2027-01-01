import { Link, useNavigate } from "react-router";
import { formatCents, formatDate, ORDER_STATUS, plural } from "../lib/format";
import type { OrderRow } from "../lib/types";
import { Badge } from "./ui";

/** On the customer's own page, the customer and the articles are left out. */
type Row = Pick<OrderRow, "id" | "number" | "status" | "totalCents" | "createdAt"> & Partial<Pick<OrderRow, "customerName" | "email" | "itemCount" | "refundedCents">> & { readonly note?: string | false };

function OrderLine({ order, full }: { readonly order: Row; readonly full: boolean }) {
  const navigate = useNavigate();
  const path = `/orders/${order.id}`;
  const badge = <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>;
  return (
    <tr onClick={() => void navigate(path)}>
      <td className="nowrap"><Link to={path} onClick={(event) => event.stopPropagation()}><strong>#{order.number}</strong></Link>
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
export function OrdersTable({ orders, busy = false }: { readonly orders: readonly Row[]; readonly busy?: boolean }) {
  const full = orders.some((order) => order.customerName !== undefined);
  return (
    <div className="table-wrap" aria-busy={busy}>
      <table className="table-links">
        <thead><tr><th>Commande</th><th className="wide-only">Date</th>{full && <th>Client</th>}<th className="wide-only">Statut</th>{full && <th className="wide-only">Articles</th>}<th className="right">Total</th></tr></thead>
        <tbody>{orders.map((order) => <OrderLine key={order.id} order={order} full={full} />)}</tbody>
      </table>
    </div>
  );
}
