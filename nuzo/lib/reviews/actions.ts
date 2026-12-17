"use server";

import { sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/auth";
import { adminFromSession } from "../admin/session";
import { normaliseEmail } from "../auth/session-email";
import { getProduct } from "../catalog/queries";
import { getDb } from "../db/client";
import { REVIEW_POINTS } from "../loyalty/rules";
import { claimRateLimit } from "../rate-limit";
import { routes } from "../routes";
import { getReviewEligibility, receivedProductCondition, REVIEWS_TAG } from "./queries";
import { authorNameFrom, parseReview } from "./rules";

export interface ReviewFormState {
  readonly error: string | null;
  readonly sent: boolean;
}

const MAX_REVIEWS_PER_HOUR = 20;
const fail = (error: string): ReviewFormState => ({ error, sent: false });

/**
 * Publishes a review and credits its points in one statement. The purchase check sits
 * in the same statement, and the unique index allows one review per account and product,
 * so neither a forged request nor a double click can earn points twice.
 */
export async function submitReviewAction(_previous: ReviewFormState, formData: FormData): Promise<ReviewFormState> {
  const session = await auth();
  const email = normaliseEmail(session?.user?.email);
  if (!email) return fail("Votre session a expiré. Reconnectez-vous pour donner votre avis.");
  const db = getDb();
  if (!db) return fail("Les avis sont momentanément indisponibles.");

  const slug = formData.get("slug");
  if (typeof slug !== "string" || !getProduct(slug)) return fail("Produit introuvable.");
  const parsed = parseReview(formData.get("rating"), formData.get("body"));
  if (!parsed.ok) return fail(parsed.error);
  if (!(await claimRateLimit(db, `review:${email}`, MAX_REVIEWS_PER_HOUR))) {
    return fail("Trop d’avis envoyés en peu de temps. Réessayez plus tard.");
  }

  const { rating, body } = parsed.review;
  const result = await db.execute(sql`
    WITH inserted AS (
      INSERT INTO product_reviews (product_slug, account_email, author_name, rating, body)
      SELECT ${slug}, ${email}, ${authorNameFrom(session?.user?.name)}, ${rating}, ${body}
      WHERE ${receivedProductCondition(email, slug)}
      ON CONFLICT (account_email, product_slug) DO NOTHING
      RETURNING id, account_email
    )
    INSERT INTO loyalty_entries (account_email, points, reason, review_id)
    SELECT account_email, ${REVIEW_POINTS}, 'review'::loyalty_reason, id FROM inserted
    RETURNING review_id
  `);
  if (result.rows.length === 0) {
    const eligibility = await getReviewEligibility(db, email, slug);
    return fail(
      eligibility === "already_reviewed"
        ? "Vous avez déjà donné votre avis sur ce produit."
        : "Les avis sont réservés aux clientes qui ont reçu ce produit.",
    );
  }
  updateTag(REVIEWS_TAG);
  return { error: null, sent: true };
}

/** Back office: hides an insulting or off-topic review, or shows it again. */
export async function setReviewHiddenAction(formData: FormData): Promise<void> {
  if (!(await adminFromSession())) return;
  const db = getDb();
  const id = Number(formData.get("id"));
  if (!db || !Number.isInteger(id) || id <= 0) return;
  const hidden = formData.get("hidden") === "true";
  await db.execute(sql`UPDATE product_reviews SET hidden = ${hidden} WHERE id = ${id}`);
  updateTag(REVIEWS_TAG);
  revalidatePath(routes.adminReviews);
}
