import { useState } from "react";
import { api, ApiError } from "../lib/api";
import { useAction } from "../lib/hooks";
import type { TeamMember } from "../lib/types";
import { AccessFields, type AccessDraft } from "./access-fields";
import { CopyButton } from "./copy-button";
import { Banner, Button, ErrorBanner, Modal, TextField } from "./ui";

interface FirstPassword {
  readonly initialPassword: string;
}

interface DialogProps {
  readonly onClose: () => void;
  readonly onDone: (message: string) => void;
}

interface OwnPasswordProps {
  readonly value: string;
  readonly error: string | undefined;
  readonly onChange: (value: string) => void;
}

/** Asked again before giving access to someone or taking it away. */
function OwnPassword({ value, error, onChange }: OwnPasswordProps) {
  return <TextField label="Votre mot de passe" type="password" autoComplete="current-password" required value={value} error={error} help="Pour confirmer que c’est bien vous." onChange={onChange} />;
}

/** Shown once: nobody can read it again afterwards, so Escape does not close it (`busy`). */
function FirstPasswordDialog({ name, email, password, onClose }: { readonly name: string; readonly email: string; readonly password: string; readonly onClose: () => void }) {
  return (
    <Modal title={`Accès de ${name}`} busy onClose={onClose} onSubmit={onClose} footer={<Button type="submit" variant="primary">J’ai transmis l’accès</Button>}>
      <Banner tone="warning">Ce mot de passe ne sera plus jamais affiché. Transmettez-le à {name} par un moyen sûr, pas dans un message public.</Banner>
      <dl className="access">
        <dt>Adresse</dt><dd className="anywhere">{window.location.origin}</dd>
        <dt>E-mail</dt><dd className="anywhere">{email}</dd>
        <dt>Mot de passe</dt><dd className="anywhere"><code>{password}</code> <CopyButton text={password} what="le mot de passe" /></dd>
      </dl>
      <p className="muted small">À la première connexion, {name} crée sa passkey sur son appareil, puis peut changer ce mot de passe dans « Mon compte ».</p>
    </Modal>
  );
}

interface InviteForm extends AccessDraft {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export function InviteDialog({ onClose, onDone }: DialogProps) {
  const [form, setForm] = useState<InviteForm>({ name: "", email: "", password: "", owner: false, permissions: ["orders"] });
  const [first, setFirst] = useState<string>();
  const action = useAction();
  const { fields = {} } = action.error ?? {};
  const name = form.name.trim();
  const submit = () => action.run(async () => setFirst((await api<FirstPassword>("/staff", { method: "POST", body: form })).initialPassword));
  if (first) return <FirstPasswordDialog name={name} email={form.email.trim().toLowerCase()} password={first} onClose={() => onDone("Compte créé")} />;
  return (
    <Modal title="Ajouter une personne" busy={action.pending} onClose={onClose} onSubmit={() => void submit()} footer={<>
      <Button disabled={action.pending} onClick={onClose}>Retour</Button><Button type="submit" variant="primary" pending={action.pending}>Créer le compte</Button>
    </>}>
      <ErrorBanner error={action.error} />
      <TextField label="Nom" required maxLength={80} value={form.name} error={fields.name} onChange={(value) => setForm({ ...form, name: value })} />
      <TextField label="E-mail" type="email" autoComplete="off" required value={form.email} error={fields.email} onChange={(email) => setForm({ ...form, email })} />
      <AccessFields value={form} error={fields.permissions} onChange={({ owner, permissions }) => setForm({ ...form, owner, permissions })} />
      <OwnPassword value={form.password} error={fields.password} onChange={(password) => setForm({ ...form, password })} />
    </Modal>
  );
}

const ACCESS = {
  disable: { title: "Désactiver l’accès", button: "Désactiver", done: "Accès désactivé", text: "Ses sessions se ferment tout de suite. Vous pourrez réactiver le compte plus tard." },
  enable: { title: "Réactiver l’accès", button: "Réactiver", done: "Accès réactivé", text: "Le compte s’ouvre à nouveau, avec le même mot de passe et la même passkey." },
  reset: { title: "Réinitialiser l’accès", button: "Réinitialiser", done: "Accès réinitialisé", text: "Pour un appareil ou un mot de passe perdu. Ses sessions se ferment, sa passkey est oubliée et un nouveau mot de passe est créé." },
} as const;
export type AccessChange = keyof typeof ACCESS;

export function AccessDialog({ member, change, onClose, onDone }: DialogProps & { readonly member: TeamMember; readonly change: AccessChange }) {
  const [password, setPassword] = useState("");
  const [first, setFirst] = useState<string>();
  const action = useAction();
  const text = ACCESS[change];
  const submit = async () => {
    const done = await action.run(async () => {
      if (change === "reset") setFirst((await api<FirstPassword>(`/staff/${member.id}/reset`, { method: "POST", body: { password } })).initialPassword);
      else await api(`/staff/${member.id}/disabled`, { method: "PUT", body: { disabled: change === "disable", password } });
    });
    if (done && change !== "reset") onDone(text.done);
  };
  if (first) return <FirstPasswordDialog name={member.name} email={member.email} password={first} onClose={() => onDone(text.done)} />;
  return (
    <Modal title={`${text.title} de ${member.name}`} busy={action.pending} onClose={onClose} onSubmit={() => void submit()} footer={<>
      <Button disabled={action.pending} onClick={onClose}>Retour</Button><Button type="submit" variant={change === "enable" ? "primary" : "critical"} pending={action.pending}>{text.button}</Button>
    </>}>
      <ErrorBanner error={action.error} />
      <p>{text.text}</p>
      <OwnPassword value={password} error={action.error?.fields.password} onChange={setPassword} />
    </Modal>
  );
}

export function PermissionsDialog({ member, onClose, onDone }: DialogProps & { readonly member: TeamMember }) {
  const [form, setForm] = useState({ owner: member.owner, permissions: member.permissions, password: "" });
  const action = useAction();
  const { fields = {} } = action.error ?? {};
  const submit = async () => {
    if (await action.run(() => api(`/staff/${member.id}/access`, { method: "PUT", body: form }))) onDone("Droits enregistrés");
  };
  return (
    <Modal title={`Droits de ${member.name}`} busy={action.pending} onClose={onClose} onSubmit={() => void submit()} footer={<>
      <Button disabled={action.pending} onClick={onClose}>Retour</Button><Button type="submit" variant="primary" pending={action.pending}>Enregistrer</Button>
    </>}>
      <ErrorBanner error={action.error} />
      <AccessFields value={form} error={fields.permissions} onChange={({ owner, permissions }) => setForm({ ...form, owner, permissions })} />
      <OwnPassword value={form.password} error={fields.password} onChange={(password) => setForm({ ...form, password })} />
      <p className="muted small">Le changement s’applique tout de suite, sans déconnecter la personne.</p>
    </Modal>
  );
}

export function ChangePasswordDialog({ onClose, onDone }: DialogProps) {
  const [form, setForm] = useState({ password: "", next: "", again: "" });
  const action = useAction();
  const { fields = {} } = action.error ?? {};
  const submit = async () => {
    const done = await action.run(async () => {
      if (form.next !== form.again) throw new ApiError(422, "invalid", "Vérifiez les champs signalés.", { again: "Les deux mots de passe ne sont pas identiques." });
      await api("/session/password", { method: "PUT", body: { password: form.password, next: form.next } });
    });
    if (done) onDone("Mot de passe changé");
  };
  return (
    <Modal title="Changer mon mot de passe" busy={action.pending} onClose={onClose} onSubmit={() => void submit()} footer={<>
      <Button disabled={action.pending} onClick={onClose}>Retour</Button><Button type="submit" variant="primary" pending={action.pending}>Changer</Button>
    </>}>
      <ErrorBanner error={action.error} />
      <TextField label="Mot de passe actuel" type="password" autoComplete="current-password" required value={form.password} error={fields.password} onChange={(password) => setForm({ ...form, password })} />
      <TextField label="Nouveau mot de passe" type="password" autoComplete="new-password" required minLength={12} value={form.next} error={fields.next} help="12 caractères au moins." onChange={(next) => setForm({ ...form, next })} />
      <TextField label="Nouveau mot de passe, encore" type="password" autoComplete="new-password" required value={form.again} error={fields.again} onChange={(again) => setForm({ ...form, again })} />
      <p className="muted small">Votre passkey ne change pas. Vos autres appareils sont déconnectés.</p>
    </Modal>
  );
}
