import { useState } from "react";
import { Link, useParams } from "react-router";
import { AreaLink } from "../components/access";
import { SaveBar } from "../components/save-bar";
import { useSession } from "../components/session";
import { Badge, Button, Card, ErrorBanner, Loading, Page, RefreshError, TextArea } from "../components/ui";
import { api } from "../lib/api";
import { customerPath, formatDate, MESSAGE_STATUS } from "../lib/format";
import { useAction, useLoad } from "../lib/hooks";
import type { SupportMessage } from "../lib/types";

interface MessageProps {
  readonly message: SupportMessage;
  readonly onChange: (message: SupportMessage) => void;
  readonly reload: () => void;
}

interface ReplyFormProps extends MessageProps {
  readonly reply: string;
  readonly setReply: (reply: string) => void;
}

function ReplyForm({ message, onChange, reload, reply, setReply }: ReplyFormProps) {
  const { notify } = useSession();
  const action = useAction();
  const written = reply.trim() !== "";
  const send = () => action.run(async () => {
    onChange(await api<SupportMessage>(`/messages/${message.id}/reply`, { method: "POST", body: { reply } }));
    setReply("");
    notify("Réponse envoyée");
  });
  return (
    <Card title="Répondre">
      <SaveBar dirty={written} pending={action.pending} holdWhilePending label="Réponse non envoyée" saveLabel="Envoyer" pendingLabel="Envoi…" onSave={() => void send()} onDiscard={() => { setReply(""); action.clear(); }} />
      <div className="stack">
        <ErrorBanner error={action.error} {...(action.error?.status === 409 && { retry: reload })} />
        <TextArea label="Votre réponse" rows={7} maxLength={4000} value={reply} disabled={action.pending} error={action.error?.fields.reply} onChange={setReply}
          help="Envoyée par e-mail et affichée dans l’espace du client. Une seule réponse par message : elle ne pourra pas être modifiée." />
        <div className="row"><Button variant="primary" pending={action.pending} disabled={!written} onClick={() => void send()}>Envoyer la réponse</Button></div>
      </div>
    </Card>
  );
}

function MessageView({ message, onChange, reload }: MessageProps) {
  const { notify } = useSession();
  // Kept here: closing the message, or an answer sent by a colleague, must not erase what is being written.
  const [reply, setReply] = useState("");
  const action = useAction();
  const status = MESSAGE_STATUS[message.status];
  const closed = message.status === "closed";
  const toggle = () => action.run(async () => {
    onChange(await api<SupportMessage>(`/messages/${message.id}/closed`, { method: "PUT", body: { closed: !closed } }));
    notify(closed ? "Message rouvert" : "Message clos");
  });
  return (
    <Page narrow title={message.subject} back="/messages" badge={<Badge tone={status.tone}>{status.label}</Badge>} subtitle={formatDate(message.createdAt)}
      actions={<Button pending={action.pending} onClick={() => void toggle()}>{closed ? "Rouvrir" : "Clore"}</Button>}>
      <ErrorBanner error={action.error} />
      <div className="columns">
        <div className="stack">
          <Card title="Message du client"><p className="prose">{message.message}</p></Card>
          {message.reply !== null && <Card title="Votre réponse"><p className="prose reply">{message.reply}</p>{message.repliedAt && <p className="small muted">{formatDate(message.repliedAt)}</p>}</Card>}
          {message.status === "open" && <ReplyForm message={message} onChange={onChange} reload={reload} reply={reply} setReply={setReply} />}
          {message.status !== "open" && reply.trim() !== "" && <Card title="Votre brouillon, non envoyé" actions={<Button onClick={() => setReply("")}>Effacer</Button>}><p className="prose">{reply}</p></Card>}
        </div>
        <Card title="Client">
          <p className="prose"><Link to={customerPath(message.accountEmail)}>{message.name || message.accountEmail}</Link>{message.name && <><br />{message.accountEmail}</>}</p>
          {message.orderNumber !== null && <><h3>Commande concernée</h3><p>{message.orderId ? <AreaLink area="orders" to={`/orders/${message.orderId}`}>#{message.orderNumber}</AreaLink> : `#${message.orderNumber}`}</p></>}
        </Card>
      </div>
    </Page>
  );
}

export function MessagePage() {
  const { id = "" } = useParams();
  const { data, error, reload, replace } = useLoad<SupportMessage>(`/messages/${encodeURIComponent(id)}`);
  if (error && !data) return <Page title="Message" back="/messages"><ErrorBanner error={error} retry={reload} /></Page>;
  return data ? <><RefreshError error={error} retry={reload} /><MessageView key={data.id} message={data} onChange={replace} reload={reload} /></> : <Loading />;
}
