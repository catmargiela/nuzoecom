import { useState } from "react";
import { api } from "../lib/api";
import { formatCents, formatDate, type Tone } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Refund } from "../lib/types";
import { useCan } from "./access";
import { Badge, Banner, Button, Card, Checkbox, ErrorBanner } from "./ui";

const STATUS: Readonly<Record<Refund["status"], { readonly label: string; readonly tone: Tone }>> = {
  requested: { label: "Sans réponse de Stripe", tone: "warning" },
  processing: { label: "En cours chez Stripe", tone: "info" },
  succeeded: { label: "Remboursé", tone: "success" },
  failed: { label: "Échec", tone: "critical" },
};

const failure = (refund: Refund): string => (refund.errorCode === "abandoned" ? "Abandonné" : `Refusé (${refund.errorCode || "raison inconnue"})`);

function RefundLine({ orderId, refund, onChange }: { readonly orderId: string; readonly refund: Refund; readonly onChange: () => void }) {
  const action = useAction();
  const allowed = useCan()("refunds");
  const [checkedOnStripe, setCheckedOnStripe] = useState(false);
  const act = async (name: "check" | "send" | "abandon") => {
    const body = name === "abandon" ? { body: { checkedOnStripe } } : {};
    if (await action.run(() => api(`/orders/${orderId}/refunds/${refund.id}/${name}`, { method: "POST", ...body }))) onChange();
  };
  return (
    <li className="stack">
      <div className="row between wrap">
        <div className="anywhere"><strong>{formatCents(refund.amountCents)}</strong> <Badge tone={STATUS[refund.status].tone}>{refund.status === "failed" ? failure(refund) : STATUS[refund.status].label}</Badge>
          <div className="small muted">{formatDate(refund.createdAt)} · {refund.staffEmail}{refund.note && ` · ${refund.note}`}</div></div>
        {allowed && refund.status === "processing" && <Button pending={action.pending} onClick={() => void act("check")}>Actualiser</Button>}
      </div>
      <ErrorBanner error={action.error} />
      {allowed && refund.status === "requested" && (
        <Banner tone="warning" title="On ne sait pas si ce remboursement est parti">
          <p>Vérifiez d’abord. S’il reste sans réponse, renvoyez-le, ou abandonnez-le après 10 minutes.</p>
          <div className="row wrap">
            <Button variant="primary" pending={action.pending} onClick={() => void act("check")}>Vérifier chez Stripe</Button>
            <Button pending={action.pending} onClick={() => void act("send")}>Renvoyer</Button>
            <Button pending={action.pending} onClick={() => void act("abandon")}>Abandonner</Button>
          </div>
          <Checkbox label="J’ai vérifié dans Stripe qu’il n’existe pas (pour abandonner si Stripe ne répond pas)" checked={checkedOnStripe} onChange={setCheckedOnStripe} />
        </Banner>
      )}
    </li>
  );
}

export function OrderRefunds({ orderId, refunds, onChange }: { readonly orderId: string; readonly refunds: readonly Refund[]; readonly onChange: () => void }) {
  if (refunds.length === 0) return null;
  return <Card title="Remboursements"><ul className="plain-list stack">{refunds.map((refund) => <RefundLine key={refund.id} orderId={orderId} refund={refund} onChange={onChange} />)}</ul></Card>;
}
