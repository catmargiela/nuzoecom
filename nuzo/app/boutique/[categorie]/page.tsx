import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view";
import { findCollectionPage, getCategories } from "@/lib/catalog/live";
import { routes } from "@/lib/routes";

type Props = PageProps<"/boutique/[categorie]">;

export async function generateStaticParams(): Promise<{ categorie: string }[]> {
  return (await getCategories()).map((category) => ({ categorie: category.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = (await findCollectionPage((await params).categorie, true))?.collection;
  return category ? { title: category.name, description: category.description } : {};
}

async function CategoryContent({ params }: Pick<Props, "params">) {
  const found = await findCollectionPage((await params).categorie, true);
  if (!found) notFound();
  const { collection: category, products } = found;

  return (
    <CatalogView
      eyebrow="La boutique"
      title={category.name}
      description={category.description}
      products={products}
      activeHref={routes.category(category.slug)}
    />
  );
}

export default function CategoryPage({ params }: Props) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}
