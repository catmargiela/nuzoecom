import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view";
import { COLLECTIONS } from "@/lib/catalog/categories";
import { getLiveProductsByCollection } from "@/lib/catalog/live";
import { getCollection } from "@/lib/catalog/queries";
import { routes } from "@/lib/routes";

type Props = PageProps<"/collections/[collection]">;

export async function generateStaticParams(): Promise<{ collection: string }[]> {
  return COLLECTIONS.map((collection) => ({ collection: collection.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = getCollection((await params).collection);
  return collection ? { title: collection.name, description: collection.description } : {};
}

async function CollectionContent({ params }: Pick<Props, "params">) {
  const collection = getCollection((await params).collection);
  if (!collection) notFound();

  return (
    <CatalogView
      eyebrow="Collection"
      title={collection.name}
      description={collection.description}
      products={await getLiveProductsByCollection(collection.slug)}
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
