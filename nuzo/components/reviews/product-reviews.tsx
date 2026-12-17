import Link from "next/link";
import { Suspense } from "react";
import { routes } from "@/lib/routes";
import { formatDate } from "@/lib/format";
import { REVIEW_POINTS } from "@/lib/loyalty/rules";
import { getProductReviews } from "@/lib/reviews/queries";
import { ReviewFormSlot } from "./review-form-slot";
import { Stars } from "./stars";

interface ProductReviewsProps {
  slug: string;
}

/** Customer reviews of a product, with the information the law asks for about how they are collected. */
export async function ProductReviews({ slug }: ProductReviewsProps) {
  const { count, average, reviews } = await getProductReviews(slug);
  return (
    <section aria-labelledby="reviews-title" className="mx-auto max-w-4xl px-5 pb-20 lg:px-10">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 border-t border-line pt-12">
        <h2 id="reviews-title" className="font-display text-4xl italic">Avis clientes</h2>
        {average !== null ? (
          <p className="flex items-baseline gap-2">
            <Stars rating={average} className="text-xl" decorative />
            <span className="text-ink-soft">
              {average.toLocaleString("fr-FR")} / 5 · {count} avis
            </span>
          </p>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-ink-soft">
        Avis vérifiés : seules les clientes ayant reçu ce produit peuvent en publier un. Chaque avis publié rapporte{" "}
        {REVIEW_POINTS} points de fidélité, qu’il soit positif ou négatif. Les avis sont publiés sans modification ; un avis
        injurieux ou sans rapport avec le produit peut être retiré, jamais en raison de sa note. Pour signaler un avis,{" "}
        <Link href={routes.contact} className="text-mauve-deep underline underline-offset-4">
          écrivez-nous
        </Link>
        .
      </p>

      {reviews.length === 0 ? (
        <p className="mt-8 text-ink-soft">Aucun avis pour le moment.</p>
      ) : (
        <ul className="mt-8 space-y-6">
          {reviews.map((review) => (
            <li key={review.id} className="border-b border-line pb-6">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <Stars rating={review.rating} />
                <span className="font-display text-xl">{review.authorName}</span>
                <span className="text-sm text-ink-soft">{formatDate(new Date(review.createdAt))}</span>
                <span className="text-sm text-ink-soft">· Achat vérifié · {REVIEW_POINTS} points de fidélité offerts</span>
              </div>
              <p className="mt-2 whitespace-pre-line">{review.body}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-10">
        <Suspense fallback={<div className="min-h-24" />}>
          <ReviewFormSlot slug={slug} />
        </Suspense>
      </div>
    </section>
  );
}
