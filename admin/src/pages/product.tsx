import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { CatalogNotice } from "../components/catalog-notice";
import { ProductMediaCard } from "../components/product-media";
import { ProductOptionsCard } from "../components/product-options";
import { ProductVariantsCard } from "../components/product-variants";
import { SaveBar } from "../components/save-bar";
import { useSession } from "../components/session";
import { Badge, Banner, Button, Card, Checkbox, ErrorBanner, Loading, Modal, Page, RefreshError, Select, TextArea, TextField } from "../components/ui";
import { api } from "../lib/api";
import { plural, PRODUCT_STATUS } from "../lib/format";
import { useAction, useLoad } from "../lib/hooks";
import { BLANK_PRODUCT, toDraft, toPayload, type ProductDraft } from "../lib/product-draft";
import type { Collection, List, Product, ProductStatus } from "../lib/types";

type Fields = Readonly<Record<string, string>>;
type Update = (change: (draft: ProductDraft) => ProductDraft) => void;

interface SectionProps {
  readonly draft: ProductDraft;
  readonly fields: Fields;
  readonly set: (change: Partial<ProductDraft>) => void;
}

function MainCard({ draft, fields, set }: SectionProps) {
  return (
    <Card><div className="stack">
      <TextField label="Titre" value={draft.title} error={fields.title} onChange={(title) => set({ title })} />
      <TextField label="Accroche" value={draft.tagline} error={fields.tagline} onChange={(tagline) => set({ tagline })} />
      <TextArea label="Description" rows={7} value={draft.description} error={fields.description} onChange={(description) => set({ description })} />
      <TextArea label="Points forts" rows={4} help="Un par ligne." value={draft.highlights} error={fields.highlights} onChange={(highlights) => set({ highlights })} />
    </div></Card>
  );
}

function SearchCard({ draft, fields, set }: SectionProps) {
  return (
    <Card title="Référencement"><div className="stack">
      <div className="seo-preview"><div className="seo-title">{draft.seoTitle || draft.title || "Titre du produit"}</div><div className="small muted">/produits/{draft.handle || "…"}</div><div className="small">{draft.seoDescription || draft.tagline}</div></div>
      <TextField label="Titre pour les moteurs de recherche" maxLength={70} value={draft.seoTitle} error={fields.seoTitle} onChange={(seoTitle) => set({ seoTitle })} />
      <TextArea label="Description pour les moteurs de recherche" rows={3} maxLength={320} value={draft.seoDescription} error={fields.seoDescription} onChange={(seoDescription) => set({ seoDescription })} />
      <TextField label="Adresse de la page" value={draft.handle} error={fields.handle} help="Vide : créée à partir du titre." onChange={(handle) => set({ handle })} />
    </div></Card>
  );
}

const STATUSES: readonly { readonly value: ProductStatus; readonly label: string }[] = [
  { value: "active", label: PRODUCT_STATUS.active.label }, { value: "draft", label: PRODUCT_STATUS.draft.label }, { value: "archived", label: PRODUCT_STATUS.archived.label }];

function SideCards({ draft, fields, set }: SectionProps) {
  const collections = useLoad<List<Collection>>("/collections?limit=200");
  const toggle = (id: string, on: boolean) => set({ collectionIds: on ? [...draft.collectionIds, id] : draft.collectionIds.filter((other) => other !== id) });
  return (
    <div className="stack">
      <Card title="Statut"><Select label="Statut" hideLabel value={draft.status} options={STATUSES} error={fields.status} onChange={(status) => set({ status })} /></Card>
      <Card title="Organisation"><div className="stack">
        <TextField label="Type" value={draft.productType} error={fields.productType} onChange={(productType) => set({ productType })} />
        <TextField label="Marque" value={draft.vendor} error={fields.vendor} onChange={(vendor) => set({ vendor })} />
        <TextField label="Étiquettes" help="Séparées par des virgules." value={draft.tags} error={fields.tags} onChange={(tags) => set({ tags })} />
      </div></Card>
      <Card title="Collections"><div className="stack">
        <ErrorBanner error={collections.error} retry={collections.reload} />
        {fields.collectionIds && <p className="field-error">{fields.collectionIds}</p>}
        {collections.data?.items.length === 0 && <p className="muted">Aucune collection.</p>}
        {collections.data?.items.map((collection) => <Checkbox key={collection.id} label={collection.title} checked={draft.collectionIds.includes(collection.id)} onChange={(on) => toggle(collection.id, on)} />)}
      </div></Card>
    </div>
  );
}

interface EditorProps {
  readonly product: Product | null;
  readonly onSaved: (product: Product) => void;
  readonly reload: () => void;
}

function useProductEditor({ product, onSaved }: Omit<EditorProps, "reload">) {
  const initial = product ? toDraft(product) : BLANK_PRODUCT;
  const [draft, setDraft] = useState(initial);
  const [localFields, setLocalFields] = useState<Fields>({});
  const saving = useAction();
  const update: Update = (change) => setDraft(change);
  const save = async () => {
    const payload = toPayload(draft);
    setLocalFields(payload.ok ? {} : payload.fields);
    if (!payload.ok) return;
    await saving.run(async () => onSaved(await api<Product>(product ? `/products/${product.id}` : "/products", { method: product ? "PUT" : "POST", body: payload.body })));
  };
  const discard = () => { setDraft(initial); setLocalFields({}); saving.clear(); };
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const fields: Fields = Object.keys(localFields).length > 0 ? localFields : (saving.error?.fields ?? {});
  return { draft, update, save, discard, dirty, fields, invalid: Object.keys(localFields).length > 0, saving };
}

function ProductEditor({ product, onSaved, reload }: EditorProps) {
  const navigate = useNavigate();
  const { notify } = useSession();
  const editor = useProductEditor({ product, onSaved });
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const other = useAction();
  const { draft, fields, update, saving } = editor;
  const set = (change: Partial<ProductDraft>) => update((current) => ({ ...current, ...change }));
  const kept = new Set(draft.variants.map((variant) => variant.id));
  const lost = product?.variants.filter((variant) => !kept.has(variant.id)) ?? [];
  const save = () => { setConfirming(false); void editor.save(); };
  const duplicate = () => other.run(async () => {
    const copy = await api<Product>(`/products/${product?.id}/duplicate`, { method: "POST" });
    notify("Copie créée en brouillon");
    await navigate(`/products/${copy.id}`);
  });
  const remove = () => other.run(async () => {
    await api(`/products/${product?.id}`, { method: "DELETE" });
    notify("Produit supprimé");
    await navigate("/products");
  });
  return (
    <Page narrow title={product?.title ?? "Ajouter un produit"} back="/products" badge={product && <Badge tone={PRODUCT_STATUS[product.status].tone}>{PRODUCT_STATUS[product.status].label}</Badge>} actions={product ? <>
      <Button disabled={editor.dirty} pending={other.pending} onClick={() => void duplicate()}>Dupliquer</Button>
      <Button variant="critical" disabled={editor.dirty} onClick={() => setDeleting(true)}>Supprimer</Button>
    </> : undefined}>
      <SaveBar dirty={editor.dirty} pending={saving.pending} waiting={uploading} onSave={() => { if (lost.length > 0) setConfirming(true); else save(); }} onDiscard={editor.discard} />
      <CatalogNotice />
      {editor.invalid && <Banner tone="critical">Vérifiez les champs signalés.</Banner>}
      <ErrorBanner error={saving.error} {...(saving.error?.status === 409 ? { retry: reload } : {})} />
      <ErrorBanner error={other.error} />
      <fieldset className="columns" disabled={saving.pending}>
        <div className="stack">
          <MainCard draft={draft} fields={fields} set={set} />
          <ProductMediaCard media={draft.media} options={draft.options} fields={fields} onPending={setUploading} update={(change) => update((current) => ({ ...current, media: change(current.media) }))} />
          <ProductOptionsCard draft={draft} fields={fields} update={update} />
          <ProductVariantsCard variants={draft.variants} fields={fields} onChange={(key, change) => update((current) => ({ ...current, variants: current.variants.map((variant) => (variant.key === key ? { ...variant, ...change } : variant)) }))} />
          <SearchCard draft={draft} fields={fields} set={set} />
        </div>
        <SideCards draft={draft} fields={fields} set={set} />
      </fieldset>
      {confirming && <Modal title={`Supprimer ${plural(lost.length, "variante")} ?`} onClose={() => setConfirming(false)} footer={<><Button onClick={() => setConfirming(false)}>Retour</Button><Button variant="critical" onClick={save}>Supprimer et enregistrer</Button></>}>
        <p>Leur stock, leur référence et leur prix seront perdus :</p>
        <ul>{lost.map((variant) => <li key={variant.id}>{variant.optionValues.join(" / ") || "Variante unique"}{variant.trackInventory && ` (${variant.stock} en stock)`}</li>)}</ul>
      </Modal>}
      {deleting && <Modal title="Supprimer ce produit ?" onClose={() => setDeleting(false)} footer={<><Button onClick={() => setDeleting(false)}>Retour</Button><Button variant="critical" pending={other.pending} onClick={() => void remove()}>Supprimer</Button></>}><ErrorBanner error={other.error} /><p>La suppression est définitive.</p></Modal>}
    </Page>
  );
}

function ExistingProduct({ id }: { readonly id: string }) {
  const { notify } = useSession();
  const { data, error, reload, replace } = useLoad<Product>(`/products/${encodeURIComponent(id)}`);
  // Counts the copies received, so that the form starts again from each one.
  const [round, setRound] = useState(0);
  if (error && !data) return <Page title="Produit" back="/products"><ErrorBanner error={error} retry={reload} /></Page>;
  if (!data) return <Loading />;
  const saved = (product: Product) => { replace(product); setRound((value) => value + 1); notify("Produit enregistré"); };
  return <><RefreshError error={error} retry={reload} /><ProductEditor key={`${data.version}-${round}`} product={data} onSaved={saved} reload={() => { setRound((value) => value + 1); reload(); }} /></>;
}

export function ProductPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { notify } = useSession();
  if (id !== "new") return <ExistingProduct key={id} id={id} />;
  return <ProductEditor key="new" product={null} reload={() => undefined} onSaved={(product) => { notify("Produit créé"); void navigate(`/products/${product.id}`, { replace: true }); }} />;
}
