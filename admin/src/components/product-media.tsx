import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import type { ProductMedia, ProductOption } from "../lib/types";
import { ImageUpload } from "./image-upload";
import { Card, Select, TextField } from "./ui";

interface ProductMediaCardProps {
  readonly media: readonly ProductMedia[];
  readonly options: readonly ProductOption[];
  readonly fields: Readonly<Record<string, string>>;
  readonly onPending: (pending: boolean) => void;
  readonly update: (change: (media: readonly ProductMedia[]) => readonly ProductMedia[]) => void;
}

const swap = (media: readonly ProductMedia[], from: number, to: number): readonly ProductMedia[] => {
  const [a, b] = [media[from], media[to]];
  return a && b ? media.with(from, b).with(to, a) : media;
};

export function ProductMediaCard({ media, options, fields, onPending, update }: ProductMediaCardProps) {
  const names = [...new Set(options.flatMap((option) => option.values.map((value) => value.name)))];
  const choices = [{ value: "", label: "Toutes les variantes" }, ...names.map((name) => ({ value: name, label: name }))];
  const edit = (index: number, change: Partial<ProductMedia>) => update((all) => all.map((item, at) => (at === index ? { ...item, ...change } : item)));
  return (
    <Card title="Images">
      <div className="stack">
        {fields.media && <p className="field-error">{fields.media}</p>}
        {media.map((_, index) => [fields[`media.${index}.url`], fields[`media.${index}.optionValue`]].filter(Boolean).map((message) => <p key={`${index} ${message}`} className="field-error">Image {index + 1} : {message}</p>))}
        <ul className="media-grid plain-list">
          {media.map((item, index) => (
            <li key={`${item.url} ${media.slice(0, index).filter((other) => other.url === item.url).length}`}>
              <img src={item.url} alt={item.alt} loading="lazy" />
              <div className="row between">
                <span className="small muted">{index === 0 ? "Principale" : `Image ${index + 1}`}</span>
                <span className="row">
                  <button type="button" className="icon-button" aria-label={`Avancer l’image ${index + 1}`} disabled={index === 0} onClick={() => update((all) => swap(all, index, index - 1))}><ArrowLeft size={14} /></button>
                  <button type="button" className="icon-button" aria-label={`Reculer l’image ${index + 1}`} disabled={index === media.length - 1} onClick={() => update((all) => swap(all, index, index + 1))}><ArrowRight size={14} /></button>
                  <button type="button" className="icon-button" aria-label={`Retirer l’image ${index + 1}`} onClick={() => update((all) => all.filter((_, at) => at !== index))}><Trash2 size={14} /></button>
                </span>
              </div>
              <TextField label={`Description de l’image ${index + 1}`} hideLabel placeholder="Description (accessibilité)" value={item.alt} error={fields[`media.${index}.alt`]} onChange={(alt) => edit(index, { alt })} />
              {names.length > 0 && <Select label={`Variante de l’image ${index + 1}`} hideLabel options={choices} value={item.optionValue} onChange={(optionValue) => edit(index, { optionValue })} />}
            </li>
          ))}
        </ul>
        <ImageUpload multiple onPending={onPending} onUploaded={(url) => update((all) => [...all, { url, alt: "", optionValue: "" }])} />
      </div>
    </Card>
  );
}
