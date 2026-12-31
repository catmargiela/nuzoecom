import { useState } from "react";
import { api } from "../lib/api";
import { centsToInput, formatCents, parseCents } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Order, OrderStatus, Refund } from "../lib/types";
import { Banner, Button, Checkbox, ErrorBanner, Modal, TextArea, TextField } from "./ui";

interface StatusText {
  readonly button: string;
  readonly title: string;
  readonly done: string;
  /** What happens besides the status, said before confirming. */
  readonly effect?: string;
}

const EMAILED = "Le client reçoit un e-mail.";

/** `from` matters once: back to "delivered" after a request means the return is refused. */
export function statusText(from: OrderStatus, to: OrderStatus): StatusText {
  if (from === "return_requested" && to === "delivered") {
    return { button: "Refuser le retour", title: "Refuser le retour", done: "Retour refusé", effect: `${EMAILED} Expliquez la raison dans le message.` };
  }
  const texts: Readonly<Record<OrderStatus, StatusText>> = {
    paid: { button: "", title: "", done: "" },
    processing: { button: "Commencer la préparation", title: "Commencer la préparation", done: "Commande en préparation" },
    shipped: { button: "Expédier", title: "Expédier la commande", done: "Commande expédiée", effect: EMAILED },
    delivered: { button: "Marquer comme livrée", title: "Marquer comme livrée", done: "Commande livrée", effect: EMAILED },
    return_requested: { button: "Enregistrer une demande de retour", title: "Demande de retour", done: "Demande de retour enregistrée" },
    returned: { button: "Retour reçu", title: "Confirmer la réception du retour", done: "Retour reçu", effect: `${EMAILED} Les articles reviennent en stock et les points gagnés sont repris.` },
    refunded: { button: "Marquer comme remboursée", title: "Marquer comme remboursée", done: "Commande remboursée", effect: EMAILED },
    cancelled: { button: "Annuler la commande", title: "Annuler la commande", done: "Commande annulée", effect: `${EMAILED} Les articles reviennent en stock. Le remboursement se fait ensuite, à part.` },
  };
  return texts[to];
}

interface DialogProps {
  readonly order: Order;
  readonly onClose: () => void;
  readonly onDone: (message: string) => void;
}

export function StatusDialog({ order, to, onClose, onDone }: DialogProps & { readonly to: OrderStatus }) {
  const [form, setForm] = useState({ note: "", carrier: "", trackingNumber: "", confirmRefunded: false });
  const action = useAction();
  const text = statusText(order.status, to);
  const submit = async () => {
    const saved = await action.run(() => api(`/orders/${order.id}/status`, { method: "POST", body: { from: order.status, to, ...form } }));
    if (saved) onDone(text.done);
  };
  const { fields = {} } = action.error ?? {};
  return (
    <Modal title={text.title} onClose={onClose} onSubmit={() => void submit()} footer={<>
      <Button onClick={onClose}>Retour</Button>
      <Button type="submit" variant={to === "cancelled" ? "critical" : "primary"} pending={action.pending}>{text.button}</Button>
    </>}>
      <ErrorBanner error={action.error} />
      {fields.to && <Banner tone="warning">{fields.to}</Banner>}
      {to === "shipped" && <>
        <TextField label="Numéro de suivi" required value={form.trackingNumber} error={fields.trackingNumber} onChange={(trackingNumber) => setForm({ ...form, trackingNumber })} />
        <TextField label="Transporteur" placeholder="Colissimo" value={form.carrier} error={fields.carrier} onChange={(carrier) => setForm({ ...form, carrier })} />
      </>}
      {to === "refunded" && order.refundableCents > 0 && (
        <Checkbox label={`Je confirme que le client a reçu ce qui lui est dû (${formatCents(order.refundableCents)} n’ont pas été remboursés ici)`} checked={form.confirmRefunded} onChange={(confirmRefunded) => setForm({ ...form, confirmRefunded })} />
      )}
      <TextArea label="Message pour le client (facultatif)" rows={3} maxLength={500} value={form.note} error={fields.note} help="Visible dans son suivi de commande." onChange={(note) => setForm({ ...form, note })} />
      {text.effect && <p className="muted small">{text.effect}</p>}
    </Modal>
  );
}

export function RefundDialog({ order, onClose, onDone }: DialogProps) {
  // Kept for the whole life of the dialog: sending again after an error cannot pay twice.
  const [id] = useState(() => crypto.randomUUID());
  const [amount, setAmount] = useState(centsToInput(order.refundableCents));
  const [note, setNote] = useState("");
  const action = useAction();
  const cents = parseCents(amount);
  const submit = async () => {
    let refund: Refund | undefined;
    const answered = await action.run(async () => {
      refund = await api<Refund>(`/orders/${order.id}/refunds`, { method: "POST", body: { id, amountCents: cents, note } });
    });
    if (answered) onDone(refund?.status === "failed" ? "Stripe a refusé le remboursement" : "Remboursement envoyé");
  };
  const { fields = {} } = action.error ?? {};
  const unsure = action.error?.code === "refund_unknown";
  // After an error the refund may exist: the order is read again before another can be asked for.
  const close = () => {
    if (action.error) onDone(unsure ? "Vérifiez le remboursement en attente" : "Commande actualisée");
    else onClose();
  };
  return (
    <Modal title="Rembourser" busy={action.pending} onClose={close} onSubmit={() => void submit()} footer={<>
      <Button disabled={action.pending} onClick={close}>Fermer</Button>
      {!unsure && <Button type="submit" variant="primary" pending={action.pending} disabled={cents === null || cents === 0}>Rembourser {cents ? formatCents(cents) : ""}</Button>}
    </>}>
      <ErrorBanner error={action.error} />
      <TextField label="Montant" suffix="€" inputMode="decimal" value={amount} disabled={unsure} onChange={setAmount}
        error={fields.amountCents ?? (cents === null ? "Montant invalide." : undefined)} help={`${formatCents(order.refundableCents)} au maximum`} />
      <TextField label="Raison (interne)" value={note} maxLength={500} disabled={unsure} error={fields.note} onChange={setNote} />
      <p className="muted small">L’argent repart sur la carte du client par Stripe. Le stock ne change pas.</p>
    </Modal>
  );
}
