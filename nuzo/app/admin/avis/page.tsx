import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { Stars } from "@/components/reviews/stars";
import { requireAdmin } from "@/lib/admin/session";
import { getProduct } from "@/lib/catalog/queries";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { setReviewHiddenAction } from "@/lib/reviews/actions";
import { listAllReviews } from "@/lib/reviews/queries";
import { routes } from "@/lib/routes";

async function ReviewsList() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const reviews = await listAllReviews(db);
  if (reviews.length === 0) return <p className="text-ink-soft">Aucun avis pour le moment.</p>;

  return (
    <ul className="space-y-5">
      {reviews.map((review) => (
        <li key={review.id} className={`rounded-[4px] border border-line p-5 ${review.hidden ? "bg-shell/60" : "bg-ivory"}`}>
          <p className="flex flex-wrap items-baseline gap-x-3 text-sm text-ink-soft">
            <Stars rating={review.rating} className="text-base" />
            <Link href={routes.product(review.productSlug)} className="text-ink hover:text-mauve-deep">
              {getProduct(review.productSlug)?.name ?? review.productSlug}
            </Link>
            <span>
              {review.authorName} ·{" "}
              <Link href={routes.adminCustomer(review.accountEmail)} className="hover:text-mauve-deep">
                {review.accountEmail}
              </Link>{" "}
              · {formatDate(review.createdAt)}
            </span>
            {review.hidden ? <span className="font-medium text-mauve-deep">Masqué</span> : null}
          </p>
          <p className="mt-2 whitespace-pre-line">{review.body}</p>
          <form action={setReviewHiddenAction} className="mt-3">
            <input type="hidden" name="id" value={review.id} />
            <input type="hidden" name="hidden" value={review.hidden ? "false" : "true"} />
            <button
              type="submit"
              aria-label={`${review.hidden ? "Republier" : "Masquer"} l’avis de ${review.authorName} sur ${getProduct(review.productSlug)?.name ?? review.productSlug}`}
              className="text-sm text-mauve-deep underline-offset-4 hover:underline"
            >
              {review.hidden ? "Republier l’avis" : "Masquer l’avis"}
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export default function AdminReviewsPage() {
  return (
    <section aria-labelledby="reviews">
      <h1 id="reviews" className="font-display text-4xl italic">Avis clientes</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Les avis sont publiés dès leur envoi. Masquez seulement un avis injurieux ou hors sujet : un avis négatif mais
        honnête doit rester visible. Les points déjà gagnés restent acquis.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <ReviewsList />
        </Suspense>
      </div>
    </section>
  );
}
