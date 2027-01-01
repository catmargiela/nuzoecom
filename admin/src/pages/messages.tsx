import { Link, useNavigate } from "react-router";
import { Badge, Card, EmptyState, ErrorBanner, Loading, Page, Pagination, SearchBox, Tabs } from "../components/ui";
import { formatDate, MESSAGE_STATUS } from "../lib/format";
import type { SupportMessage } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const TABS = [
  { value: "", label: "Tous" },
  { value: "open", label: "À répondre" },
  { value: "answered", label: "Répondus" },
  { value: "closed", label: "Clos" },
] as const;

export function MessagesPage() {
  const navigate = useNavigate();
  const list = useList<SupportMessage>("/messages", { q: "q", status: "status" });
  const status = list.get("status");
  return (
    <Page title="Messages" subtitle="Demandes envoyées depuis l’espace client">
      <Card flush>
        <div className="toolbar">
          <Tabs tabs={TABS} value={TABS.find((tab) => tab.value === status)?.value ?? ""} onChange={(value) => list.set("status", value)} />
          <SearchBox value={list.get("q")} onChange={(value) => list.set("q", value)} placeholder="E-mail, sujet ou texte" />
        </div>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? (
          <EmptyState title="Aucun message">{(status || list.get("q")) && "Essayez un autre filtre."}</EmptyState>
        ) : (
          <div className="table-wrap" aria-busy={list.loading}>
            <table className="table-links">
              <thead><tr><th>Message</th><th className="wide-only">Client</th><th className="wide-only">Statut</th><th className="wide-only">Date</th></tr></thead>
              <tbody>
                {list.data.items.map((message) => (
                  <tr key={message.id} onClick={() => void navigate(`/messages/${message.id}`)}>
                    <td><Link to={`/messages/${message.id}`} onClick={(event) => event.stopPropagation()}><strong>{message.subject}</strong></Link><div className="small phone-only anywhere">{message.name || message.accountEmail}</div><div className="small muted excerpt">{message.message}</div><div className="phone-only"><Badge tone={MESSAGE_STATUS[message.status].tone}>{MESSAGE_STATUS[message.status].label}</Badge></div></td>
                    <td className="wide-only">{message.name || message.accountEmail}</td>
                    <td className="wide-only"><Badge tone={MESSAGE_STATUS[message.status].tone}>{MESSAGE_STATUS[message.status].label}</Badge></td>
                    <td className="wide-only muted nowrap">{formatDate(message.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
    </Page>
  );
}
