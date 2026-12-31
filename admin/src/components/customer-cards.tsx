import { Link } from "react-router";
import { formatCents, formatDate, formatFullDay, MESSAGE_STATUS, ORDER_STATUS, plural } from "../lib/format";
import type { Customer, CustomerProduct } from "../lib/types";
import { Stars } from "./stars";
import { Badge, Card, EmptyState, Thumbnail } from "./ui";

interface CustomerProps {
  readonly customer: Customer;
}

export function CustomerOrders({ customer }: CustomerProps) {
  return (
    <Card title="Commandes" flush>
      {customer.orders.length === 0 ? <EmptyState title="Aucune commande" /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Commande</th><th>Date</th><th>Statut</th><th className="right">Total</th></tr></thead>
          <tbody>{customer.orders.map((order) => (
            <tr key={order.id}>
              <td><Link to={`/orders/${order.id}`}>#{order.number}</Link>{order.guest && customer.hasAccount && <div className="small muted">passée sans se connecter</div>}</td>
              <td>{formatDate(order.createdAt)}</td>
              <td><Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge></td>
              <td className="right">{formatCents(order.totalCents)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {customer.orderCount > customer.orders.length && <p className="card-pad small muted">Seules les {customer.orders.length} dernières commandes sont affichées.</p>}
    </Card>
  );
}

export function CustomerMessages({ customer }: CustomerProps) {
  if (customer.messages.length === 0) return null;
  return (
    <Card title="Messages">
      <ul className="plain-list line-items">{customer.messages.map((message) => (
        <li key={message.id}><Link className="grow" to={`/messages/${message.id}`}>{message.subject}</Link><span className="small muted">{formatDate(message.createdAt)}</span>
          <Badge tone={MESSAGE_STATUS[message.status].tone}>{MESSAGE_STATUS[message.status].label}</Badge></li>
      ))}</ul>
    </Card>
  );
}

export function CustomerReviews({ customer }: CustomerProps) {
  if (customer.reviews.length === 0) return null;
  return (
    <Card title="Avis">
      <ul className="plain-list history">{customer.reviews.map((review) => (
        <li key={review.id}><div className="row wrap"><Stars rating={review.rating} /><strong>{review.productTitle}</strong>{review.hidden && <Badge tone="neutral">Masqué</Badge>}</div><p className="prose">{review.body}</p></li>
      ))}</ul>
    </Card>
  );
}

function ProductLine({ product, detail }: { readonly product: CustomerProduct; readonly detail?: string }) {
  const title = product.title || product.slug;
  return <li><Thumbnail url={product.imageUrl} /><div className="grow">{product.id ? <Link to={`/products/${product.id}`}>{title}</Link> : title}{detail && <div className="small muted">{detail}</div>}</div></li>;
}

export function CustomerCart({ customer }: CustomerProps) {
  if (customer.cart.length === 0 && customer.favourites.length === 0) return null;
  return (
    <Card title="Panier et favoris">
      {customer.cart.length > 0 && <><h3>Panier en cours</h3><ul className="plain-list line-items">{customer.cart.map((line) => <ProductLine key={`${line.slug} ${line.colorId}`} product={line} detail={`${line.colorId} × ${line.quantity}`} />)}</ul></>}
      {customer.favourites.length > 0 && <><h3>Favoris</h3><ul className="plain-list line-items">{customer.favourites.map((product) => <ProductLine key={product.slug} product={product} />)}</ul></>}
    </Card>
  );
}

const GENDERS = { female: "Femme", male: "Homme", other: "Autre", unspecified: "Non précisé" } as const;

function signInLabel({ hasAccount, passwordConfirmed }: Customer): string {
  if (!hasAccount) return "Sans compte";
  if (passwordConfirmed === null) return "Sans mot de passe (Google)";
  return passwordConfirmed ? "E-mail et mot de passe" : "Adresse e-mail pas encore confirmée";
}

export function CustomerProfile({ customer }: CustomerProps) {
  return (
    <Card title="Coordonnées">
      <p className="prose"><a href={`mailto:${customer.email}`}>{customer.email}</a>{customer.phone && <><br /><a href={`tel:${customer.phone}`}>{customer.phone}</a></>}</p>
      <h3>Connexion</h3><p>{signInLabel(customer)}</p>
      {customer.birthDate && <><h3>Date de naissance</h3><p>{formatFullDay(customer.birthDate)}</p></>}
      {customer.gender && <><h3>Genre</h3><p>{GENDERS[customer.gender]}</p></>}
      {customer.hasAccount && <><h3>Fidélité</h3><p>{plural(customer.points, "point")}</p></>}
      {customer.addresses.map((address) => (
        <div key={address.id}><h3>{address.isDefault ? "Adresse par défaut" : "Autre adresse"}</h3>
          <address>{address.firstName} {address.lastName}<br />{address.line1}<br />{address.line2 && <>{address.line2}<br /></>}{address.postalCode} {address.city}<br />{address.country}</address></div>
      ))}
    </Card>
  );
}
