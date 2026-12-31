import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_LINK, AdminBadge, adminButton, AdminCard, AdminEmpty, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
import { Stars } from "@/components/reviews/stars";
import { requireAdmin } from "@/lib/admin/session";
import { getProduct } from "@/lib/catalog/queries";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { setReviewHiddenAction } from "@/lib/reviews/actions";
import { listAllReviews } from "@/lib/reviews/queries";
import { routes } from "@/lib/routes";

async function Reviews() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const reviews = await listAllReviews(db);

  return (
    <AdminPage
      title="Avis"
      subtitle="Les avis sont publiés dès leur envoi. Masquez seulement un avis injurieux ou hors sujet : un avis négatif mais honnête doit rester visible. Les points déjà gagnés restent acquis."
    >
      <AdminCard flush>
        {reviews.length === 0 ? <AdminEmpty title="Aucun avis pour le moment" /> : null}
        <ul className="divide-y divide-[#ebebeb]">
          {reviews.map((review) => {
            const productName = getProduct(review.productSlug)?.name ?? review.productSlug;
            return (
              <li key={review.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0 flex-1 basis-72 space-y-1">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars rating={review.rating} className="text-base" />
                    <Link href={routes.product(review.productSlug)} className="font-semibold hover:underline">{productName}</Link>
                    {review.hidden ? <AdminBadge>Masqué</AdminBadge> : <AdminBadge tone="success">Publié</AdminBadge>}
                  </p>
                  <p className="whitespace-pre-line">{review.body}</p>
                  <p className="text-xs text-ink-soft">
                    {review.authorName} ·{" "}
                    <Link href={routes.adminCustomer(review.accountEmail)} className={ADMIN_LINK}>{review.accountEmail}</Link>
                    {" "}· {formatDate(review.createdAt)}
                  </p>
                </div>
                <form action={setReviewHiddenAction}>
                  <input type="hidden" name="id" value={review.id} />
                  <input type="hidden" name="hidden" value={review.hidden ? "false" : "true"} />
                  <button
                    type="submit"
                    aria-label={`${review.hidden ? "Republier" : "Masquer"} l’avis de ${review.authorName} sur ${productName}`}
                    className={adminButton("secondary")}
                  >
                    {review.hidden ? "Republier" : "Masquer"}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="Avis" />}>
      <Reviews />
    </Suspense>
  );
}
