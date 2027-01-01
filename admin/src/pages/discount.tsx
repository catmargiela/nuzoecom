import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { DiscountSummary } from "../components/discount-summary";
import { SaveBar } from "../components/save-bar";
import { useSession } from "../components/session";
import { Badge, Button, Card, Checkbox, ErrorBanner, Loading, Modal, Page, RefreshError, Select, TextField } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { blankDiscount, DISCOUNT_STATUS, randomCode, toDiscountDraft, toDiscountInput, type DiscountDraft } from "../lib/discount-draft";
import { useAction, useLoad } from "../lib/hooks";
import type { Discount, DiscountKind } from "../lib/types";

const KINDS: readonly { readonly value: DiscountKind; readonly label: string }[] = [
  { value: "percentage", label: "Pourcentage sur la commande" },
  { value: "fixed_amount", label: "Montant fixe sur la commande" },
  { value: "free_shipping", label: "Livraison offerte" },
];

interface FieldsProps {
  readonly draft: DiscountDraft;
  readonly fields: Readonly<Record<string, string>>;
  readonly set: (change: Partial<DiscountDraft>) => void;
}

function DiscountFields({ draft, fields, set }: FieldsProps) {
  return (
    <div className="stack">
      <Card title="Code de réduction" actions={<Button variant="plain" onClick={() => set({ code: randomCode() })}>Générer un code</Button>}>
        <TextField label="Code" value={draft.code} error={fields.code} autoComplete="off" spellCheck={false} maxLength={40} style={{ textTransform: "uppercase" }} help="Les clientes le saisissent au moment de commander." onChange={(code) => set({ code })} />
      </Card>
      <Card title="Valeur"><div className="form-grid">
        <Select label="Type" value={draft.kind} options={KINDS} error={fields.kind} onChange={(kind) => set({ kind, value: "" })} />
        {draft.kind !== "free_shipping" && <TextField label={draft.kind === "percentage" ? "Pourcentage" : "Montant"} inputMode={draft.kind === "percentage" ? "numeric" : "decimal"} suffix={draft.kind === "percentage" ? "%" : "€"} value={draft.value} error={fields.value} help="Sur les articles, pas sur la livraison." onChange={(value) => set({ value })} />}
      </div></Card>
      <Card title="Conditions"><div className="stack">
        <div className="form-grid">
          <TextField label="Montant minimum d’achat" inputMode="decimal" suffix="€" value={draft.minimum} error={fields.minSubtotalCents} help="Vide : aucun minimum." onChange={(minimum) => set({ minimum })} />
          <TextField label="Nombre d’utilisations en tout" inputMode="numeric" value={draft.limit} error={fields.usageLimit} help="Vide : sans limite." onChange={(limit) => set({ limit })} />
        </div>
        <Checkbox label="Une seule utilisation par cliente" checked={draft.oncePerCustomer} onChange={(oncePerCustomer) => set({ oncePerCustomer })} />
      </div></Card>
      <Card title="Dates d’activité"><div className="form-grid">
        <TextField label="Début" name="startsAt" type="datetime-local" value={draft.startsAt} error={fields.startsAt} onChange={(startsAt) => set({ startsAt })} />
        <TextField label="Fin" name="endsAt" type="datetime-local" value={draft.endsAt} error={fields.endsAt} help="Vide : sans date de fin." onChange={(endsAt) => set({ endsAt })} />
      </div></Card>
    </div>
  );
}

interface EditorProps {
  readonly discount: Discount | null;
  readonly onSaved: (discount: Discount) => void;
  readonly reload: () => void;
}

function DiscountEditor({ discount, onSaved, reload }: EditorProps) {
  const navigate = useNavigate();
  const { notify } = useSession();
  const [initial] = useState(() => (discount ? toDiscountDraft(discount) : blankDiscount(new Date())));
  const [draft, setDraft] = useState(initial);
  const [deleting, setDeleting] = useState(false);
  const saving = useAction();
  const removing = useAction();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const form = useRef<HTMLFieldSetElement>(null);
  const save = () => saving.run(async () => {
    // A date typed halfway reads as empty: without this, an unfinished end date would mean no end at all.
    const unfinished = form.current?.querySelector<HTMLInputElement>("input[type=datetime-local]:invalid");
    if (unfinished) throw new ApiError(422, "invalid", "Vérifiez les champs signalés.", { [unfinished.name]: "Complétez la date et l’heure." });
    const checked = toDiscountInput(draft, discount?.version ?? 0);
    if (!checked.ok) throw new ApiError(422, "invalid", "Vérifiez les champs signalés.", checked.fields);
    onSaved(await api<Discount>(discount ? `/discounts/${discount.id}` : "/discounts", { method: discount ? "PUT" : "POST", body: checked.input }));
  });
  const remove = () => removing.run(async () => { await api(`/discounts/${discount?.id}`, { method: "DELETE" }); notify("Réduction supprimée"); await navigate("/discounts"); });
  const status = discount && DISCOUNT_STATUS[discount.status];
  return (
    <Page narrow title={discount?.code ?? "Créer une réduction"} back="/discounts" badge={status && <Badge tone={status.tone}>{status.label}</Badge>} actions={discount && <Button variant="critical" disabled={dirty} onClick={() => setDeleting(true)}>Supprimer</Button>}>
      <SaveBar dirty={dirty} pending={saving.pending} onSave={() => void save()} onDiscard={() => { setDraft(initial); saving.clear(); }} />
      <ErrorBanner error={saving.error} {...(saving.error?.status === 409 ? { retry: reload } : {})} />
      <fieldset ref={form} className="columns" disabled={saving.pending}>
        <DiscountFields draft={draft} fields={saving.error?.fields ?? {}} set={(change) => setDraft((current) => ({ ...current, ...change }))} />
        <div className="stack">
          <DiscountSummary draft={draft} discount={discount} />
          <Card title="Statut"><Checkbox label="Code utilisable" checked={draft.enabled} onChange={(enabled) => setDraft((current) => ({ ...current, enabled }))} /></Card>
        </div>
      </fieldset>
      {deleting && <Modal title={`Supprimer ${discount?.code} ?`} busy={removing.pending} onClose={() => setDeleting(false)} footer={<><Button disabled={removing.pending} onClick={() => setDeleting(false)}>Retour</Button><Button variant="critical" pending={removing.pending} onClick={() => void remove()}>Supprimer</Button></>}><ErrorBanner error={removing.error} /><p>Le code ne marchera plus. Les commandes qui l’ont utilisé ne changent pas.</p></Modal>}
    </Page>
  );
}

function ExistingDiscount({ id }: { readonly id: string }) {
  const { notify } = useSession();
  const { data, error, reload, replace } = useLoad<Discount>(`/discounts/${encodeURIComponent(id)}`);
  const [round, setRound] = useState(0);
  if (error && !data) return <Page title="Réduction" back="/discounts"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Loading />;
  return <><RefreshError error={error} retry={reload} /><DiscountEditor key={`${data.version}-${round}`} discount={data} reload={() => { setRound((value) => value + 1); reload(); }} onSaved={(saved) => { replace(saved); setRound((value) => value + 1); notify("Réduction enregistrée"); }} /></>;
}

export function DiscountPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { notify } = useSession();
  if (id !== "new") return <ExistingDiscount key={id} id={id} />;
  return <DiscountEditor key="new" discount={null} reload={() => undefined} onSaved={(saved) => { notify("Réduction créée"); void navigate(`/discounts/${saved.id}`, { replace: true }); }} />;
}
