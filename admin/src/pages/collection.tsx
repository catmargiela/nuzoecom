import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ImageUpload } from "../components/image-upload";
import { SaveBar } from "../components/save-bar";
import { useSession } from "../components/session";
import { Button, Card, Checkbox, ErrorBanner, Loading, Modal, Page, RefreshError, Select, TextArea, TextField, Thumbnail } from "../components/ui";
import { api } from "../lib/api";
import { useAction, useLoad } from "../lib/hooks";
import type { CollectionDetail, List, ProductRow } from "../lib/types";

type Draft = Pick<CollectionDetail, "version" | "handle" | "title" | "description" | "imageUrl" | "published" | "productIds">;

const BLANK: Draft = { version: 0, handle: "", title: "", description: "", imageUrl: "", published: true, productIds: [] };

const toDraft = ({ version, handle, title, description, imageUrl, published, productIds }: CollectionDetail): Draft => ({ version, handle, title, description, imageUrl, published, productIds });

function ProductPicker({ ids, onChange }: { readonly ids: readonly string[]; readonly onChange: (ids: readonly string[]) => void }) {
  const products = useLoad<List<ProductRow>>("/products?limit=200&sort=title");
  if (!products.data) return products.error ? <ErrorBanner error={products.error} retry={products.reload} /> : <Loading />;
  const byId = new Map(products.data.items.map((product) => [product.id, product]));
  const others = products.data.items.filter((product) => !ids.includes(product.id));
  const swap = (from: number, to: number) => {
    const [a, b] = [ids[from], ids[to]];
    if (a && b) onChange(ids.with(from, b).with(to, a));
  };
  return (
    <div className="stack">
      {others.length > 0 && <Select label="Ajouter un produit" value="" options={[{ value: "", label: "Choisir…" }, ...others.map((product) => ({ value: product.id, label: product.title }))]} onChange={(id) => { if (id) onChange([...ids, id]); }} />}
      <ol className="plain-list line-items">
        {ids.map((id, index) => {
          const title = byId.get(id)?.title ?? "Autre produit";
          return (
            <li key={id}><span className="muted">{index + 1}.</span><Thumbnail url={byId.get(id)?.imageUrl ?? ""} /><span className="grow">{title}</span>
              <button type="button" className="icon-button" aria-label={`Monter ${title}`} disabled={index === 0} onClick={() => swap(index, index - 1)}><ArrowUp size={16} /></button>
              <button type="button" className="icon-button" aria-label={`Descendre ${title}`} disabled={index === ids.length - 1} onClick={() => swap(index, index + 1)}><ArrowDown size={16} /></button>
              <button type="button" className="icon-button" aria-label={`Retirer ${title}`} onClick={() => onChange(ids.filter((other) => other !== id))}><X size={16} /></button></li>
          );
        })}
      </ol>
      {ids.length === 0 && <p className="muted">Aucun produit dans cette collection.</p>}
    </div>
  );
}

interface EditorProps {
  readonly collection: CollectionDetail | null;
  readonly onSaved: (collection: CollectionDetail) => void;
  readonly reload: () => void;
}

function CollectionEditor({ collection, onSaved, reload }: EditorProps) {
  const navigate = useNavigate();
  const { notify } = useSession();
  const initial = collection ? toDraft(collection) : BLANK;
  const [draft, setDraft] = useState(initial);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const saving = useAction();
  const removing = useAction();
  const set = (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change }));
  const { fields = {} } = saving.error ?? {};
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const save = () => saving.run(async () => onSaved(await api<CollectionDetail>(collection ? `/collections/${collection.id}` : "/collections", { method: collection ? "PUT" : "POST", body: draft })));
  const remove = () => removing.run(async () => { await api(`/collections/${collection?.id}`, { method: "DELETE" }); notify("Collection supprimée"); await navigate("/collections"); });
  return (
    <Page narrow title={collection?.title ?? "Créer une collection"} back="/collections" actions={collection && <Button variant="critical" disabled={dirty} onClick={() => setDeleting(true)}>Supprimer</Button>}>
      <SaveBar dirty={dirty} pending={saving.pending} waiting={uploading} onSave={() => void save()} onDiscard={() => { setDraft(initial); saving.clear(); }} />
      <ErrorBanner error={saving.error} {...(saving.error?.status === 409 ? { retry: reload } : {})} />
      <fieldset className="columns" disabled={saving.pending}>
        <div className="stack">
          <Card><div className="stack">
            <TextField label="Titre" value={draft.title} error={fields.title} onChange={(title) => set({ title })} />
            <TextArea label="Description" rows={4} value={draft.description} error={fields.description} onChange={(description) => set({ description })} />
            <TextField label="Adresse de la page" value={draft.handle} error={fields.handle} help="Vide : créée à partir du titre." onChange={(handle) => set({ handle })} />
          </div></Card>
          <Card title="Produits"><ProductPicker ids={draft.productIds} onChange={(productIds) => set({ productIds })} />{fields.productIds && <p className="field-error">{fields.productIds}</p>}</Card>
        </div>
        <div className="stack">
          <Card title="Visibilité"><Checkbox label="Visible dans la boutique" checked={draft.published} onChange={(published) => set({ published })} /></Card>
          <Card title="Image"><div className="stack">
            {draft.imageUrl && <><img className="cover" src={draft.imageUrl} alt="" /><Button onClick={() => set({ imageUrl: "" })}>Retirer l’image</Button></>}
            <ImageUpload onPending={setUploading} onUploaded={(imageUrl) => set({ imageUrl })} />
          </div></Card>
        </div>
      </fieldset>
      {deleting && <Modal title="Supprimer cette collection ?" busy={removing.pending} onClose={() => setDeleting(false)} footer={<><Button disabled={removing.pending} onClick={() => setDeleting(false)}>Retour</Button><Button variant="critical" pending={removing.pending} onClick={() => void remove()}>Supprimer</Button></>}><ErrorBanner error={removing.error} /><p>Ses produits ne sont pas supprimés.</p></Modal>}
    </Page>
  );
}

function ExistingCollection({ id }: { readonly id: string }) {
  const { notify } = useSession();
  const { data, error, reload, replace } = useLoad<CollectionDetail>(`/collections/${encodeURIComponent(id)}`);
  const [round, setRound] = useState(0);
  if (error && !data) return <Page title="Collection" back="/collections"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Loading />;
  return <><RefreshError error={error} retry={reload} /><CollectionEditor key={`${data.version}-${round}`} collection={data} reload={() => { setRound((value) => value + 1); reload(); }} onSaved={(saved) => { replace(saved); setRound((value) => value + 1); notify("Collection enregistrée"); }} /></>;
}

export function CollectionPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { notify } = useSession();
  if (id !== "new") return <ExistingCollection key={id} id={id} />;
  return <CollectionEditor key="new" collection={null} reload={() => undefined} onSaved={(saved) => { notify("Collection créée"); void navigate(`/collections/${saved.id}`, { replace: true }); }} />;
}
