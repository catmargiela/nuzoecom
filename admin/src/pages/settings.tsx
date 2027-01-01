import { X } from "lucide-react";
import { useState } from "react";
import { SaveBar } from "../components/save-bar";
import { useSession } from "../components/session";
import { Button, Card, ErrorBanner, Loading, Page, RefreshError, TextField } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { useAction, useLoad } from "../lib/hooks";
import { toSettingsDraft, toSettingsInput, type SettingsDraft } from "../lib/settings-draft";
import type { ShopSettings } from "../lib/types";

const MAX_ANNOUNCEMENTS = 6;

interface AnnouncementsProps {
  readonly messages: readonly string[];
  readonly error: string | undefined;
  readonly onChange: (messages: readonly string[]) => void;
}

function Announcements({ messages, error, onChange }: AnnouncementsProps) {
  return (
    <Card title="Barre d’annonces"><div className="stack">
      <p className="muted">Les messages défilent en haut de la boutique. Sans message, la barre disparaît. Un délai ou un prix écrit ici ne suit pas les réglages de livraison.</p>
      {messages.map((message, index) => (
        // Messages have no identity of their own: their place is the key.
        <div className="row" key={index}>
          <div className="grow"><TextField label={`Message ${index + 1}`} hideLabel maxLength={80} value={message} onChange={(value) => onChange(messages.with(index, value))} /></div>
          <button type="button" className="icon-button" aria-label={`Retirer le message ${index + 1}`} onClick={() => onChange(messages.filter((_, other) => other !== index))}><X size={16} /></button>
        </div>
      ))}
      {error && <p className="field-error">{error}</p>}
      {messages.length < MAX_ANNOUNCEMENTS && <div><Button onClick={() => onChange([...messages, ""])}>Ajouter un message</Button></div>}
    </div></Card>
  );
}

interface EditorProps {
  readonly settings: ShopSettings;
  readonly onSaved: (settings: ShopSettings) => void;
  readonly reload: () => void;
}

function SettingsEditor({ settings, onSaved, reload }: EditorProps) {
  const [initial] = useState(() => toSettingsDraft(settings));
  const [draft, setDraft] = useState<SettingsDraft>(initial);
  const saving = useAction();
  const set = (change: Partial<SettingsDraft>) => setDraft((current) => ({ ...current, ...change }));
  const { fields = {} } = saving.error ?? {};
  const save = () => saving.run(async () => {
    const checked = toSettingsInput(draft, settings.version);
    if (!checked.ok) throw new ApiError(422, "invalid", "Vérifiez les champs signalés.", checked.fields);
    onSaved(await api<ShopSettings>("/settings", { method: "PUT", body: checked.input }));
  });
  return (
    <Page narrow title="Réglages" subtitle="La boutique suit en une minute environ.">
      <SaveBar dirty={JSON.stringify(draft) !== JSON.stringify(initial)} pending={saving.pending} onSave={() => void save()} onDiscard={() => { setDraft(initial); saving.clear(); }} />
      <ErrorBanner error={saving.error} {...(saving.error?.status === 409 ? { retry: reload } : {})} />
      <fieldset className="columns columns-single" disabled={saving.pending}>
        <div className="stack">
          <Card title="Contact">
            <TextField label="E-mail de la boutique" type="email" value={draft.contactEmail} error={fields.contactEmail} help="Affiché dans la boutique. Il reçoit les nouvelles commandes et les réponses des clientes." onChange={(contactEmail) => set({ contactEmail })} />
          </Card>
          <Card title="Livraison"><div className="form-grid">
            <TextField label="Frais de livraison" inputMode="decimal" suffix="€" value={draft.shipping} error={fields.shippingCents} onChange={(shipping) => set({ shipping })} />
            <TextField label="Livraison offerte dès" inputMode="decimal" suffix="€" value={draft.freeFrom} error={fields.freeShippingFromCents} help="Montant des articles, réduction déduite. Vide : jamais." onChange={(freeFrom) => set({ freeFrom })} />
            <TextField label="Délai minimum (jours ouvrés)" inputMode="numeric" value={draft.minDays} error={fields.deliveryMinDays} onChange={(minDays) => set({ minDays })} />
            <TextField label="Délai maximum (jours ouvrés)" inputMode="numeric" value={draft.maxDays} error={fields.deliveryMaxDays} onChange={(maxDays) => set({ maxDays })} />
          </div></Card>
          <Announcements messages={draft.announcements} error={fields.announcements} onChange={(announcements) => set({ announcements })} />
        </div>
      </fieldset>
    </Page>
  );
}

export function SettingsPage() {
  const { notify } = useSession();
  const { data, error, reload, replace } = useLoad<ShopSettings>("/settings");
  const [round, setRound] = useState(0);
  if (error && !data) return <Page title="Réglages"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Loading />;
  return <><RefreshError error={error} retry={reload} /><SettingsEditor key={`${data.version}-${round}`} settings={data} reload={() => { setRound((value) => value + 1); reload(); }} onSaved={(saved) => { replace(saved); notify("Réglages enregistrés"); }} /></>;
}
