import { useSearchParams } from "react-router";
import { CustomerCart, CustomerMessages, CustomerOrders, CustomerProfile, CustomerReviews } from "../components/customer-cards";
import { NoteCard } from "../components/note-card";
import { useSession } from "../components/session";
import { Badge, Card, ErrorBanner, Loading, Page, RefreshError } from "../components/ui";
import { api } from "../lib/api";
import { formatCents, formatDate } from "../lib/format";
import { useLoad } from "../lib/hooks";
import type { Customer } from "../lib/types";

export function CustomerPage() {
  const { notify } = useSession();
  const [params] = useSearchParams();
  const { data, error, reload, replace } = useLoad<Customer>(`/customers/detail?${new URLSearchParams({ email: params.get("email") ?? "" })}`);
  if (error && !data) return <Page title="Client" back="/customers"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Loading />;
  const saveNote = async (note: string) => {
    replace(await api<Customer>("/customers/note", { method: "PUT", body: { email: data.email, note } }));
    notify("Note enregistrée");
  };
  return (
    <Page title={data.name || data.email} back="/customers" badge={!data.hasAccount && <Badge tone="neutral">Sans compte</Badge>} subtitle={`Client depuis le ${formatDate(data.firstSeen)}`}>
      <RefreshError error={error} retry={reload} />
      <div className="tiles">
        <Card title="Dépensé"><p className="figure">{formatCents(data.spentCents)}</p></Card>
        <Card title="Commandes"><p className="figure">{data.orderCount}</p></Card>
        <Card title="Panier moyen"><p className="figure">{data.keptOrders > 0 ? formatCents(Math.round(data.spentCents / data.keptOrders)) : "—"}</p></Card>
      </div>
      <div className="columns">
        <div className="stack"><CustomerOrders customer={data} /><CustomerMessages customer={data} /><CustomerReviews customer={data} /><CustomerCart customer={data} /></div>
        <div className="stack"><NoteCard key={data.email} saved={data.note} onSave={saveNote} /><CustomerProfile customer={data} /></div>
      </div>
    </Page>
  );
}
