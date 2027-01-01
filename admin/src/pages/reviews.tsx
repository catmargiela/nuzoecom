import { Link } from "react-router";
import { useSession } from "../components/session";
import { Stars } from "../components/stars";
import { Badge, Button, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { api } from "../lib/api";
import { customerPath, formatDate } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Review } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [
  { value: "", label: "Tous" },
  { value: "visible", label: "Publiés" },
  { value: "hidden", label: "Masqués" },
  { value: "low", label: "1 ou 2 étoiles" },
] as const;

function ReviewItem({ review, onChange }: { readonly review: Review; readonly onChange: () => void }) {
  const { notify } = useSession();
  const action = useAction();
  const toggle = () => action.run(async () => {
    await api(`/reviews/${review.id}/hidden`, { method: "PUT", body: { hidden: !review.hidden } });
    notify(review.hidden ? "Avis republié" : "Avis masqué");
    onChange();
  });
  const verb = review.hidden ? "Republier" : "Masquer";
  return (
    <li className="stack review">
      <div className="row wrap">
        <Stars rating={review.rating} />
        <strong>{review.productId ? <Link to={`/products/${review.productId}`}>{review.productTitle}</Link> : review.productTitle}</strong>
        {review.hidden ? <Badge tone="neutral">Masqué</Badge> : <Badge tone="success">Publié</Badge>}
        <span className="push"><Button aria-label={`${verb} l’avis de ${review.authorName} sur ${review.productTitle}`} pending={action.pending} onClick={() => void toggle()}>{verb}</Button></span>
      </div>
      <ErrorBanner error={action.error} />
      <p className="prose">{review.body}</p>
      <p className="small muted">{review.authorName} · {review.accountEmail && <><Link to={customerPath(review.accountEmail)}>{review.accountEmail}</Link> · </>}{formatDate(review.createdAt)}</p>
    </li>
  );
}

export function ReviewsPage() {
  const list = useList<Review>("/reviews", { q: "q", status: "status" });
  const status = list.get("status");
  return (
    <Page title="Avis" subtitle="Un avis masqué disparaît de la boutique en quelques minutes, sans être supprimé">
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === status)?.value ?? ""} onChange={(value) => list.set("status", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="Produit, client ou texte" />
        </div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title="Aucun avis">{(status || list.get("q")) && "Essayez un autre filtre."}</EmptyState>
        ) : <ul className="plain-list" aria-busy={list.loading}>{list.data.items.map((review) => <ReviewItem key={review.id} review={review} onChange={list.reload} />)}</ul>}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
