import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { normaliseEmail } from "@/lib/auth/session-email";
import { getDb } from "@/lib/db/client";
import { REVIEW_POINTS } from "@/lib/loyalty/rules";
import { getReviewEligibility } from "@/lib/reviews/queries";
import { routes } from "@/lib/routes";
import { ReviewForm } from "./review-form";

interface ReviewFormSlotProps {
  slug: string;
}

/** Per-visitor part of the reviews: reads the session, so it renders inside <Suspense>. */
export async function ReviewFormSlot({ slug }: ReviewFormSlotProps) {
  const session = await getSession();
  const email = normaliseEmail(session?.user?.email);
  if (!email) {
    return (
      <p className="text-ink-soft">
        Vous avez reçu ce produit ?{" "}
        <Link
          href={`${routes.signIn}?callbackUrl=${encodeURIComponent(routes.product(slug))}`}
          className="text-mauve-deep underline underline-offset-4"
        >
          Connectez-vous
        </Link>{" "}
        pour donner votre avis et gagner {REVIEW_POINTS} points.
      </p>
    );
  }
  const db = getDb();
  if (!db) return null;
  const eligibility = await getReviewEligibility(db, email, slug).catch((cause: unknown) => {
    console.error("[reviews] Eligibility unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return null;
  });
  if (eligibility === "eligible") return <ReviewForm slug={slug} />;
  // Also shown right after publishing: the page refreshes once the review is saved.
  if (eligibility === "already_reviewed") {
    return (
      <p role="status" className="rounded-[4px] bg-blush px-6 py-5">
        Merci, votre avis sur ce produit est publié. Il vous a rapporté {REVIEW_POINTS} points de fidélité.
      </p>
    );
  }
  if (eligibility === "not_received") {
    return <p className="text-ink-soft">Vous pourrez donner votre avis une fois ce produit reçu.</p>;
  }
  return null;
}
