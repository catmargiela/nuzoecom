import { useState } from "react";
import { Link } from "react-router";
import type { VariantDraft } from "../lib/product-draft";
import { Button, Card, Checkbox, Modal, TextField } from "./ui";

interface VariantFieldsProps {
  readonly variant: VariantDraft;
  readonly index: number;
  readonly fields: Readonly<Record<string, string>>;
  readonly onChange: (change: Partial<VariantDraft>) => void;
}

function VariantFields({ variant, index, fields, onChange }: VariantFieldsProps) {
  const at = (name: string) => fields[`variants.${index}.${name}`];
  return (
    <div className="stack">
      <div className="form-grid">
        <TextField label="Prix" suffix="€" inputMode="decimal" value={variant.price} error={at("priceCents")} onChange={(price) => onChange({ price })} />
        <TextField label="Prix barré" suffix="€" inputMode="decimal" value={variant.compareAt} error={at("compareAtCents")} onChange={(compareAt) => onChange({ compareAt })} />
        <TextField label="Coût d’achat" suffix="€" inputMode="decimal" value={variant.cost} error={at("costCents")} help="Jamais visible par les clients" onChange={(cost) => onChange({ cost })} />
        <TextField label="Poids" suffix="g" inputMode="numeric" value={variant.weight} error={at("weightGrams")} onChange={(weight) => onChange({ weight })} />
        <TextField label="SKU (référence)" value={variant.sku} error={at("sku") ?? fields.variants} onChange={(sku) => onChange({ sku })} />
        <TextField label="Code-barres" value={variant.barcode} error={at("barcode")} onChange={(barcode) => onChange({ barcode })} />
      </div>
      <Checkbox label="Suivre le stock" checked={variant.trackInventory} onChange={(trackInventory) => onChange({ trackInventory })} />
      {variant.trackInventory && <>
        <Checkbox label="Continuer à vendre une fois épuisé" checked={variant.allowBackorder} onChange={(allowBackorder) => onChange({ allowBackorder })} />
        {variant.id ? <p>{variant.stock} en stock · <Link to="/inventory">Modifier le stock</Link></p>
          : <TextField label="Stock de départ" inputMode="numeric" value={variant.initialStock} error={at("initialStock")} onChange={(initialStock) => onChange({ initialStock })} />}
      </>}
    </div>
  );
}

interface ProductVariantsCardProps {
  readonly variants: readonly VariantDraft[];
  readonly fields: Readonly<Record<string, string>>;
  readonly onChange: (key: string, change: Partial<VariantDraft>) => void;
}

export function ProductVariantsCard({ variants, fields, onChange }: ProductVariantsCardProps) {
  const [openKey, setOpenKey] = useState<string>();
  const [only] = variants;
  if (!only) return null;
  if (variants.length === 1 && only.optionValues.length === 0) {
    return <Card title="Prix et stock"><VariantFields variant={only} index={0} fields={fields} onChange={(change) => onChange(only.key, change)} /></Card>;
  }
  const openIndex = variants.findIndex((variant) => variant.key === openKey);
  const open = variants[openIndex];
  const wrong = (index: number) => Object.keys(fields).some((field) => field.startsWith(`variants.${index}.`));
  const mismatches = variants.flatMap((variant, index) => (fields[`variants.${index}.optionValues`] ? [`${variant.optionValues.join(" / ")} : ${fields[`variants.${index}.optionValues`]}`] : []));
  return (
    <Card title={`Variantes (${variants.length})`} flush>
      {fields.variants && <p className="field-error card-pad">{fields.variants}</p>}
      {mismatches.map((message) => <p key={message} className="field-error card-pad">{message}</p>)}
      <div className="table-wrap"><table className="table-variants">
        <thead><tr><th>Variante</th><th>Prix</th><th>Stock</th><th>SKU</th><th><span className="visually-hidden">Détails</span></th></tr></thead>
        <tbody>{variants.map((variant, index) => {
          const name = variant.optionValues.join(" / ");
          return (
            <tr key={variant.key}>
              <td><strong>{name}</strong>{!variant.id && <span className="small muted"> · nouvelle</span>}</td>
              <td className="cell-input" data-label="Prix"><TextField label={`Prix de ${name}`} hideLabel suffix="€" inputMode="decimal" value={variant.price} error={fields[`variants.${index}.priceCents`]} onChange={(price) => onChange(variant.key, { price })} /></td>
              <td className="cell-input" data-label="Stock">{!variant.trackInventory ? <span className="muted">Non suivi</span> : variant.id ? variant.stock
                : <TextField label={`Stock de départ de ${name}`} hideLabel inputMode="numeric" value={variant.initialStock} error={fields[`variants.${index}.initialStock`]} onChange={(initialStock) => onChange(variant.key, { initialStock })} />}</td>
              <td className="anywhere" data-label="SKU">{variant.sku || <span className="muted">—</span>}</td>
              <td className="right"><Button variant="plain" onClick={() => setOpenKey(variant.key)}>{wrong(index) ? "Corriger" : "Détails"}</Button></td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {open && <Modal title={open.optionValues.join(" / ")} onClose={() => setOpenKey(undefined)} onSubmit={() => setOpenKey(undefined)} footer={<Button type="submit" variant="primary">Terminé</Button>}>
        <VariantFields variant={open} index={openIndex} fields={fields} onChange={(change) => onChange(open.key, change)} />
      </Modal>}
    </Card>
  );
}
