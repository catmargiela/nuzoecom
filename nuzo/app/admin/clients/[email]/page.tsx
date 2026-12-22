import Link from "next/link";
import { BackLink } from "@/components/ui/back-link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { StatusBadge } from "@/components/account/status-badge";
import { CustomerProfile, CustomerReviewList, SavedCartList, ViewedList } from "@/components/admin/customer-saved-lists";
import { getCustomerFile } from "@/lib/admin/customers";
import { requireAdmin } from "@/lib/admin/session";
import { getLoyaltyBalance } from "@/lib/loyalty/queries";
import { normaliseEmail } from "@/lib/auth/session-email";
import { getProduct } from "@/lib/catalog/queries";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";

type CustomerFile = Awaited<ReturnType<typeof getCustomerFile>>;

const RETURN_STATUSES = new Set(["return_requested", "returned", "refunded"]);

function emailFromParam(raw: string): string | null {
  try {
    return normaliseEmail(decodeURIComponent(raw));
  } catch {
    return normaliseEmail(raw);
  }
}

interface SectionProps {
  title: string;
  empty: string;
  count: number;
  children: ReactNode;
}

function Section({ title, empty, count, children }: SectionProps) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl">
        {title} <span className="text-ink-soft">({count})</span>
      </h2>
      {count === 0 ? <p className="text-ink-soft">{empty}</p> : children}
    </section>
  );
}

interface FileProps {
  file: CustomerFile;
}

function OrdersList({ file }: FileProps) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {file.orders.map((order) => (
        <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
          <Link href={routes.adminOrder(order.id)} className="text-mauve-deep underline-offset-4 hover:underline">
            N° {order.number}
          </Link>
          <span className="text-ink-soft">{formatDate(order.createdAt)}</span>
          <StatusBadge status={order.status} />
          <span>{formatPrice(order.totalCents)}</span>
        </li>
      ))}
    </ul>
  );
}

function FavouritesList({ file }: FileProps) {
  return (
    <ul className="flex flex-wrap gap-2">
      {file.favourites.map((item) => {
        const product = getProduct(item.productSlug);
        return (
          <li key={item.productSlug} className="rounded-full border border-line px-4 py-1.5">
            {product ? <Link href={routes.product(product.slug)}>{product.name}</Link> : item.productSlug}
          </li>
        );
      })}
    </ul>
  );
}

function AddressesList({ file }: FileProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {file.addresses.map((address) => (
        <li key={address.id} className="rounded-[4px] border border-line bg-ivory p-4">
          {address.isDefault ? <p className="eyebrow">Par défaut</p> : null}
          <p>{address.firstName} {address.lastName} · {address.phone}</p>
          <p className="text-ink-soft">
            {address.line1}{address.line2 ? `, ${address.line2}` : ""}, {address.postalCode} {address.city}, {address.country}
          </p>
        </li>
      ))}
    </ul>
  );
}

function RequestsList({ file }: FileProps) {
  return (
    <ul className="space-y-3">
      {file.requests.map((request) => (
        <li key={request.id} className="rounded-[4px] border border-line bg-ivory p-4">
          <p className="text-sm text-ink-soft">{request.subject} · {formatDate(request.createdAt)} · {request.status}</p>
          <p className="mt-1 whitespace-pre-line">{request.message}</p>
          {request.reply ? <p className="mt-2 whitespace-pre-line rounded-[3px] bg-blush px-3 py-2">{request.reply}</p> : null}
        </li>
      ))}
    </ul>
  );
}

async function CustomerContent({ params }: Pick<PageProps<"/admin/clients/[email]">, "params">) {
  const { email: raw } = await params;
  await requireAdmin();
  const email = emailFromParam(raw);
  if (!email) notFound();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const [file, points] = await Promise.all([getCustomerFile(db, email), getLoyaltyBalance(db, email)]);
  const returns = { ...file, orders: file.orders.filter((order) => RETURN_STATUSES.has(order.status)) };
  const spent = file.orders
    .filter((order) => order.status !== "refunded" && order.status !== "cancelled")
    .reduce((sum, order) => sum + order.totalCents, 0);

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-4xl italic">{email}</h1>
        <p className="mt-1 text-ink-soft">{file.orders.length} commande(s) · {formatPrice(spent)} dépensés · {points} point(s) de fidélité</p>
        <p className="text-sm text-ink-soft">
          {file.signedUpAt ? `Compte créé le ${formatDate(file.signedUpAt)}` : "Jamais connecté"}
          {file.savedAt ? ` · Dernière activité enregistrée le ${formatDate(file.savedAt)}` : ""}
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="font-display text-2xl">Informations</h2>
        <CustomerProfile profile={file.profile} passwordConfirmed={file.passwordConfirmed} />
      </section>
      <Section title="Commandes" empty="Aucune commande." count={file.orders.length}><OrdersList file={file} /></Section>
      <Section title="Retours et remboursements" empty="Aucun retour." count={returns.orders.length}><OrdersList file={returns} /></Section>
      <Section title="Panier en cours" empty="Panier vide." count={file.cart.length}><SavedCartList lines={file.cart} /></Section>
      <Section title="Favoris" empty="Aucun favori enregistré sur son compte." count={file.favourites.length}><FavouritesList file={file} /></Section>
      <Section title="Adresses" empty="Aucune adresse enregistrée." count={file.addresses.length}><AddressesList file={file} /></Section>
      <Section title="Messages" empty="Aucun message." count={file.requests.length}><RequestsList file={file} /></Section>
      <Section title="Avis laissés" empty="Aucun avis." count={file.reviews.length}><CustomerReviewList reviews={file.reviews} /></Section>
      <Section title="Produits consultés récemment" empty="Aucun produit consulté." count={file.recentlyViewed.length}><ViewedList slugs={file.recentlyViewed} /></Section>
    </div>
  );
}

export default function AdminCustomerPage({ params }: PageProps<"/admin/clients/[email]">) {
  return (
    <>
      <BackLink href={routes.adminCustomers}>Clients</BackLink>
      <div className="mt-6">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[4px] bg-shell/60" />}>
          <CustomerContent params={params} />
        </Suspense>
      </div>
    </>
  );
}
