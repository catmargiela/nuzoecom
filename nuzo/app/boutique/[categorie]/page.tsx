import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view";
import { CATEGORIES } from "@/lib/catalog/categories";
import { getLiveProductsByCategory } from "@/lib/catalog/live";
import { getCategory } from "@/lib/catalog/queries";
import { routes } from "@/lib/routes";

type Props = PageProps<"/boutique/[categorie]">;

export async function generateStaticParams(): Promise<{ categorie: string }[]> {
  return CATEGORIES.map((category) => ({ categorie: category.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = getCategory((await params).categorie);
  return category ? { title: category.name, description: category.description } : {};
}

async function CategoryContent({ params }: Pick<Props, "params">) {
  const category = getCategory((await params).categorie);
  if (!category) notFound();

  return (
    <CatalogView
      eyebrow="La boutique"
      title={category.name}
      description={category.description}
      products={await getLiveProductsByCategory(category.slug)}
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
