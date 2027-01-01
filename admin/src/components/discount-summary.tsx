import { fromLocalInput, type DiscountDraft } from "../lib/discount-draft";
import { formatCents, formatDate, parseCents, parseCount, plural } from "../lib/format";
import type { Discount } from "../lib/types";
import { Card } from "./ui";

/** What the code will do, in sentences, as it is being typed. */
function sentences(draft: DiscountDraft): readonly string[] {
  const percent = parseCount(draft.value);
  const cents = parseCents(draft.value);
  const minimum = parseCents(draft.minimum);
  const limit = parseCount(draft.limit);
  const starts = fromLocalInput(draft.startsAt);
  const ends = fromLocalInput(draft.endsAt);
  return [
    draft.kind === "free_shipping" ? "Livraison offerte" : draft.kind === "percentage" ? percent !== null && `${percent} % de réduction sur les articles` : cents !== null && `${formatCents(cents)} de réduction sur les articles`,
    minimum !== null ? `À partir de ${formatCents(minimum)} d’achat` : "Sans minimum d’achat",
    limit !== null && `${plural(limit, "utilisation")} en tout`,
    draft.oncePerCustomer && "Une fois par cliente",
    starts !== null && `À partir du ${formatDate(starts)}`,
    ends !== null && `Jusqu’au ${formatDate(ends)}`,
  ].filter((line) => typeof line === "string");
}

export function DiscountSummary({ draft, discount }: { readonly draft: DiscountDraft; readonly discount: Discount | null }) {
  return (
    <Card title="Résumé">
      <p className="strong anywhere">{draft.code.toUpperCase() || "Aucun code pour le moment"}</p>
      <ul>{sentences(draft).map((line) => <li key={line}>{line}</li>)}</ul>
      {discount && <dl className="totals">
        <dt>Utilisations</dt><dd>{discount.usedCount}</dd>
        <dt>Ventes avec ce code</dt><dd>{formatCents(discount.salesCents)}</dd>
      </dl>}
    </Card>
  );
}
