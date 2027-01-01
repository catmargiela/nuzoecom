import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view";
import { findCollectionPage, getSelections } from "@/lib/catalog/live";
import { routes } from "@/lib/routes";

type Props = PageProps<"/collections/[collection]">;

export async function generateStaticParams(): Promise<{ collection: string }[]> {
  return (await getSelections()).map((collection) => ({ collection: collection.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = (await findCollectionPage((await params).collection, false))?.collection;
  return collection ? { title: collection.name, description: collection.description } : {};
}

async function CollectionContent({ params }: Pick<Props, "params">) {
  const found = await findCollectionPage((await params).collection, false);
  if (!found) notFound();
  const { collection, products } = found;

  return (
    <CatalogView
      eyebrow="Collection"
      title={collection.name}
      description={collection.description}
      products={products}
      activeHref={routes.collection(collection.slug)}
    />
  );
}

export default function CollectionPage({ params }: Props) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CollectionContent params={params} />
    </Suspense>
  );
}
