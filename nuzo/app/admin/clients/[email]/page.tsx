import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_LINK, AdminBadge, AdminCard, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
import { OrdersTable } from "@/components/admin/orders-table";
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
  /** For tables, which run edge to edge. */
  flush?: boolean;
  children: ReactNode;
}

function Section({ title, empty, count, flush = false, children }: SectionProps) {
  const isEmpty = count === 0;
  return (
    <AdminCard title={<>{title} <span className="font-normal text-ink-soft">({count})</span></>} flush={flush && !isEmpty}>
      {isEmpty ? <p className="text-ink-soft">{empty}</p> : children}
    </AdminCard>
  );
}

interface FileProps {
  file: CustomerFile;
}

function FavouritesList({ file }: FileProps) {
  return (
    <ul className="flex flex-wrap gap-2">
      {file.favourites.map((item) => {
        const product = getProduct(item.productSlug);
        return (
          <li key={item.productSlug} className="rounded-lg bg-[#ebebeb] px-2.5 py-1">
            {product ? <Link href={routes.product(product.slug)} className={ADMIN_LINK}>{product.name}</Link> : item.productSlug}
          </li>
        );
      })}
    </ul>
  );
}

function AddressesList({ file }: FileProps) {
  return (
    <ul className="divide-y divide-[#ebebeb]">
      {file.addresses.map((address) => (
        <li key={address.id} className="py-3 first:pt-0 last:pb-0">
          {address.isDefault ? <p className="mb-1"><AdminBadge>Par défaut</AdminBadge></p> : null}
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
    <ul className="divide-y divide-[#ebebeb]">
      {file.requests.map((request) => (
        <li key={request.id} className="py-3 first:pt-0 last:pb-0">
          <p className="text-xs text-ink-soft">{request.subject} · {formatDate(request.createdAt)} · {request.status}</p>
          <p className="mt-1 whitespace-pre-line">{request.message}</p>
          {request.reply ? <p className="mt-2 whitespace-pre-line rounded-lg bg-[#f1f1f1] px-3 py-2">{request.reply}</p> : null}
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
  const returns = file.orders.filter((order) => RETURN_STATUSES.has(order.status));
  const spent = file.orders
    .filter((order) => order.status !== "refunded" && order.status !== "cancelled")
    .reduce((sum, order) => sum + order.totalCents, 0);

  return (
    <AdminPage
      narrow
      title={email}
      subtitle={
        <>
          {file.signedUpAt ? `Compte créé le ${formatDate(file.signedUpAt)}` : "Jamais connecté"}
          {file.savedAt ? ` · Dernière activité enregistrée le ${formatDate(file.savedAt)}` : ""}
        </>
      }
      back={{ href: routes.adminCustomers, label: "Clients" }}
    >
      <AdminCard>
        <dl className="grid grid-cols-3 gap-4 [&_dd]:text-lg [&_dd]:font-bold [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:text-ink-soft">
          <div><dt>Dépensé</dt><dd>{formatPrice(spent)}</dd></div>
          <div><dt>Commandes</dt><dd>{file.orders.length}</dd></div>
          <div><dt>Points de fidélité</dt><dd>{points}</dd></div>
        </dl>
      </AdminCard>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Section title="Commandes" empty="Aucune commande." count={file.orders.length} flush><OrdersTable orders={file.orders} /></Section>
          <Section title="Retours et remboursements" empty="Aucun retour." count={returns.length} flush><OrdersTable orders={returns} /></Section>
          <Section title="Messages" empty="Aucun message." count={file.requests.length}><RequestsList file={file} /></Section>
          <Section title="Avis laissés" empty="Aucun avis." count={file.reviews.length}><CustomerReviewList reviews={file.reviews} /></Section>
        </div>
        <div className="space-y-4">
          <AdminCard title="Informations"><CustomerProfile profile={file.profile} passwordConfirmed={file.passwordConfirmed} /></AdminCard>
          <Section title="Adresses" empty="Aucune adresse enregistrée." count={file.addresses.length}><AddressesList file={file} /></Section>
          <Section title="Panier en cours" empty="Panier vide." count={file.cart.length}><SavedCartList lines={file.cart} /></Section>
          <Section title="Favoris" empty="Aucun favori enregistré sur son compte." count={file.favourites.length}><FavouritesList file={file} /></Section>
          <Section title="Produits consultés récemment" empty="Aucun produit consulté." count={file.recentlyViewed.length}><ViewedList slugs={file.recentlyViewed} /></Section>
        </div>
      </div>
    </AdminPage>
  );
}

export default function AdminCustomerPage({ params }: PageProps<"/admin/clients/[email]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CustomerContent params={params} />
    </Suspense>
  );
}
