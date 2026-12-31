import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { renameValue, withOptions, type ProductDraft } from "../lib/product-draft";
import type { OptionValue, ProductOption } from "../lib/types";
import { Button, Card, TextField } from "./ui";

const MAX_OPTIONS = 3;
const DEFAULT_SWATCH = "#d5b39a";

interface OptionEditorProps {
  readonly draft: ProductDraft;
  readonly index: number;
  readonly option: ProductOption;
  readonly fields: Readonly<Record<string, string>>;
  readonly update: (change: (draft: ProductDraft) => ProductDraft) => void;
}

interface ValueNameProps {
  readonly label: string;
  readonly name: string;
  readonly error: string | undefined;
  readonly taken: (name: string) => boolean;
  readonly onRename: (name: string) => void;
}

/** Keeps what is being typed, even while it is empty or the name of another value. */
function ValueName({ label, name, error, taken, onRename }: ValueNameProps) {
  const [text, setText] = useState(name);
  const [known, setKnown] = useState(name);
  const [refused, setRefused] = useState("");
  if (name !== known) {
    setKnown(name);
    if (name !== text.trim()) setText(name);
  }
  const type = (next: string) => {
    const trimmed = next.trim();
    setText(next);
    setRefused("");
    if (trimmed && trimmed !== name && !taken(trimmed)) onRename(trimmed);
  };
  const leave = () => {
    if (text.trim() !== name) setRefused(text.trim() ? `« ${text.trim()} » existe déjà.` : "Une valeur ne peut pas être vide.");
    setText(name);
  };
  return <TextField label={label} hideLabel value={text} error={error ?? (refused || undefined)} onChange={type} onBlur={leave} />;
}

function OptionEditor({ draft, index, option, fields, update }: OptionEditorProps) {
  const [added, setAdded] = useState("");
  const replace = (next: ProductOption) => update((current) => withOptions(current, current.options.with(index, next)));
  const isColor = option.name.trim().toLowerCase() === "couleur";
  const taken = (name: string) => option.values.some((value) => value.name === name);
  const add = () => {
    const name = added.trim();
    if (!name || taken(name)) return;
    replace({ ...option, values: [...option.values, { name, code: "", hex: isColor ? DEFAULT_SWATCH : "" }] });
    setAdded("");
  };
  const rename = (value: OptionValue, name: string) => update((current) => renameValue(current, index, value.name, name));
  return (
    <div className="option stack">
      <div className="row"><div className="grow"><TextField label="Nom de l’option" placeholder="Couleur, taille…" value={option.name} error={fields[`options.${index}.name`]} onChange={(name) => update((current) => ({ ...current, options: current.options.with(index, { ...option, name }) }))} /></div>
        <button type="button" className="icon-button" aria-label={`Supprimer l’option ${option.name}`} onClick={() => update((current) => withOptions(current, draft.options.filter((_, at) => at !== index)))}><Trash2 size={16} /></button></div>
      {option.values.map((value, at) => (
        <div key={at} className="row">
          {isColor && <input type="color" className="swatch" aria-label={`Couleur de ${value.name}`} value={value.hex || DEFAULT_SWATCH} onChange={(event) => replace({ ...option, values: option.values.with(at, { ...value, hex: event.target.value }) })} />}
          <div className="grow"><ValueName label={`Valeur ${at + 1}`} name={value.name} error={fields[`options.${index}.values.${at}`]} taken={taken} onRename={(name) => rename(value, name)} /></div>
          <button type="button" className="icon-button" aria-label={`Supprimer ${value.name}`} onClick={() => replace({ ...option, values: option.values.filter((_, other) => other !== at) })}><Trash2 size={16} /></button>
        </div>
      ))}
      <div className="row"><div className="grow"><TextField label="Nouvelle valeur" hideLabel placeholder="Ajouter une valeur" value={added} onChange={setAdded} error={fields[`options.${index}.values`]} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} /></div>
        <Button onClick={add} disabled={!added.trim() || taken(added.trim())}>Ajouter</Button></div>
    </div>
  );
}

export function ProductOptionsCard({ draft, fields, update }: Pick<OptionEditorProps, "draft" | "fields" | "update">) {
  return (
    <Card title="Options" actions={draft.options.length < MAX_OPTIONS && <Button variant="plain" onClick={() => update((current) => ({ ...current, options: [...current.options, { name: current.options.length === 0 ? "Couleur" : "", values: [] }] }))}><Plus size={16} aria-hidden /> Ajouter une option</Button>}>
      {draft.options.length === 0 ? <p className="muted">Ajoutez une option si le produit existe en plusieurs couleurs ou tailles.</p>
        : <div className="stack">{draft.options.map((option, index) => <OptionEditor key={index} draft={draft} index={index} option={option} fields={fields} update={update} />)}</div>}
    </Card>
  );
}
