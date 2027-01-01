import { PERMISSIONS, togglePermission, type Permission } from "../lib/permissions";
import { Banner, Checkbox } from "./ui";

export interface AccessDraft {
  readonly owner: boolean;
  readonly permissions: readonly Permission[];
}

export function AccessFields({ value, error, onChange }: { readonly value: AccessDraft; readonly error: string | undefined; readonly onChange: (value: AccessDraft) => void }) {
  return (
    <fieldset className="access-fields">
      <legend>Droits</legend>
      <Checkbox label="Propriétaire : accès à tout, équipe comprise" checked={value.owner} onChange={(owner) => onChange({ ...value, owner })} />
      {value.owner ? <Banner tone="warning">Un propriétaire peut aussi retirer l’accès aux autres, le vôtre compris.</Banner> : PERMISSIONS.map(({ id, label, help }) => (
        <Checkbox key={id} label={`${label} : ${help}`} checked={value.permissions.includes(id)} onChange={(on) => onChange({ ...value, permissions: togglePermission(value.permissions, id, on) })} />
      ))}
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}
