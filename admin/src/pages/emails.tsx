import { useState } from "react";
import { Link } from "react-router";
import { useSession } from "../components/session";
import { Badge, Button, Card, EmptyState, ErrorBanner, Loading, Modal, Page, Pagination } from "../components/ui";
import { api } from "../lib/api";
import { formatDate, type Tone } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Email } from "../lib/types";
import { PAGE_SIZE, useList } from "../lib/use-list";

const STATUS: Readonly<Record<Email["status"], { readonly label: string; readonly tone: Tone }>> = {
  pending: { label: "En attente", tone: "attention" },
  sending: { label: "En cours d’envoi", tone: "info" },
  sent: { label: "Envoyé", tone: "success" },
  failed: { label: "Échec", tone: "critical" },
};

function EmailModal({ email, onClose, onSent }: { readonly email: Email; readonly onClose: () => void; readonly onSent: () => void }) {
  const { notify } = useSession();
  const action = useAction();
  const resend = async () => {
    const sent = await action.run(() => api(`/emails/${email.id}/resend`, { method: "POST" }));
    if (sent) { notify("E-mail envoyé"); onSent(); }
  };
  const canSend = email.status === "pending" || email.status === "failed";
  return (
    <Modal title={email.subject} onClose={onClose} footer={<>
      <Button onClick={onClose}>Fermer</Button>
      {canSend && <Button variant="primary" pending={action.pending} onClick={() => void resend()}>Envoyer maintenant</Button>}
    </>}>
      <ErrorBanner error={action.error} />
      <p className="muted small">À {email.toAddress} · {formatDate(email.createdAt)}{email.lastError && ` · dernière erreur : ${email.lastError}`}</p>
      <pre className="email-body">{email.body}</pre>
      {email.orderId && <Link to={`/orders/${email.orderId}`}>Voir la commande</Link>}
    </Modal>
  );
}

export function EmailsPage() {
  const list = useList<Email>("/emails");
  const [open, setOpen] = useState<Email>();
  return (
    <Page title="E-mails" subtitle="Messages envoyés aux clients et à la boutique">
      <Card flush>
        <ErrorBanner error={list.error} retry={list.reload} />
        {!list.data ? !list.error && <Loading /> : list.data.items.length === 0 ? <EmptyState title="Aucun e-mail" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Objet</th><th className="wide-only">Destinataire</th><th>Statut</th><th className="wide-only">Date</th></tr></thead>
            <tbody>{list.data.items.map((email) => (
              <tr key={email.id}>
                <td><button type="button" className="link" onClick={() => setOpen(email)}>{email.subject}</button></td>
                <td className="wide-only">{email.toAddress}</td>
                <td><Badge tone={STATUS[email.status].tone}>{STATUS[email.status].label}</Badge></td>
                <td className="wide-only muted nowrap">{formatDate(email.createdAt)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onChange={list.setPage} />
      {open && <EmailModal email={open} onClose={() => setOpen(undefined)} onSent={() => { setOpen(undefined); list.reload(); }} />}
    </Page>
  );
}
