import Link from "next/link";
import type { CartLine } from "@/lib/cart/cart-lines";
import { COLORS, isColorId } from "@/lib/catalog/colors";
import { getProduct } from "@/lib/catalog/queries";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";

interface CartListProps {
  lines: readonly CartLine[];
}

/** The customer's current cart, as saved from their browser. */
export function SavedCartList({ lines }: CartListProps) {
  return (
    <ul className="divide-y divide-line rounded-[4px] border border-line bg-ivory">
      {lines.map((line) => {
        const product = getProduct(line.slug);
        const color = isColorId(line.colorId) ? COLORS[line.colorId].name : line.colorId;
        return (
          <li key={`${line.slug}-${line.colorId}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span>
              {product ? <Link href={routes.product(product.slug)} className="hover:text-mauve-deep">{product.name}</Link> : line.slug}
              <span className="text-ink-soft"> · {color} · × {line.quantity}</span>
            </span>
            {product ? <span>{formatPrice(product.priceCents * line.quantity)}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

interface SlugListProps {
  slugs: readonly string[];
}

/** Products the customer looked at recently, newest first. */
export function ViewedList({ slugs }: SlugListProps) {
  return (
    <ul className="flex flex-wrap gap-2">
      {slugs.map((slug) => {
        const product = getProduct(slug);
        return (
          <li key={slug} className="rounded-full border border-line px-4 py-1.5">
            {product ? <Link href={routes.product(product.slug)}>{product.name}</Link> : slug}
          </li>
        );
      })}
    </ul>
  );
}

interface ReviewItem {
  readonly id: number;
  readonly productSlug: string;
  readonly rating: number;
  readonly body: string;
  readonly hidden: boolean;
  readonly createdAt: Date;
}

interface ReviewListProps {
  reviews: readonly ReviewItem[];
}

/** Reviews the customer wrote, hidden ones included. */
export function CustomerReviewList({ reviews }: ReviewListProps) {
  return (
    <ul className="space-y-3">
      {reviews.map((review) => (
        <li key={review.id} className="rounded-[4px] border border-line bg-ivory p-4">
          <p className="text-sm text-ink-soft">
            {getProduct(review.productSlug)?.name ?? review.productSlug} · {review.rating}/5 · {formatDate(review.createdAt)}
            {review.hidden ? " · masqué" : ""}
          </p>
          <p className="mt-1 whitespace-pre-line">{review.body}</p>
        </li>
      ))}
    </ul>
  );
}

const GENDER_LABELS: Readonly<Record<string, string>> = {
  female: "Femme",
  male: "Homme",
  other: "Autre",
  unspecified: "Non précisé",
};

interface CustomerProfileProps {
  profile: {
    readonly firstName: string | null;
    readonly lastName: string | null;
    readonly birthDate: string | null;
    readonly gender: string | null;
    readonly completedAt: Date | null;
  } | null;
  passwordConfirmed: boolean | null;
}

function signInMethods(passwordConfirmed: boolean | null): string {
  if (passwordConfirmed === null) return "Google";
  return passwordConfirmed ? "E-mail et mot de passe (et Google si utilisé)" : "E-mail et mot de passe, adresse pas encore confirmée";
}

/** What the customer told about themselves; "Non précisé" when they chose not to say. */
export function CustomerProfile({ profile, passwordConfirmed }: CustomerProfileProps) {
  const answered = profile?.completedAt != null;
  const show = (value: string | null): string => value ?? (answered ? "Non précisé" : "Pas encore renseigné");
  const birth = profile?.birthDate ? formatDate(new Date(`${profile.birthDate}T12:00:00Z`)) : null;
  const rows = [
    ["Prénom", show(profile?.firstName ?? null)],
    ["Nom", show(profile?.lastName ?? null)],
    ["Date de naissance", show(birth)],
    ["Sexe", profile?.gender ? GENDER_LABELS[profile.gender] ?? profile.gender : show(null)],
    ["Connexion", signInMethods(passwordConfirmed)],
  ] as const;
  return (
    <dl className="grid gap-x-6 gap-y-2 rounded-[4px] border border-line bg-ivory p-4 sm:grid-cols-[10rem_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-ink-soft">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
