import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductDetails } from "@/components/product/product-details";
import { ProductReviews } from "@/components/reviews/product-reviews";
import { findProductPage, getLiveProducts } from "@/lib/catalog/live";

type Props = PageProps<"/produits/[slug]">;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return (await getLiveProducts()).map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await findProductPage((await params).slug);
  return product ? { title: product.seoTitle || product.name, description: product.seoDescription || product.tagline } : {};
}

async function ProductContent({ params }: Pick<Props, "params">) {
  // Hidden from the back office: the page answers "not found".
  const product = await findProductPage((await params).slug);
  if (!product) notFound();
  return (
    <>
      <ProductDetails product={product} />
      {/* Its own boundary: a slow reviews read must not hold back the product itself. */}
      <Suspense fallback={<div className="min-h-64" />}>
        <ProductReviews slug={product.slug} />
      </Suspense>
    </>
  );
}

function ProductSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto grid max-w-7xl animate-pulse gap-10 px-5 py-16 lg:grid-cols-2 lg:px-10">
      <div className="aspect-[5/4] rounded-[4px] bg-blush" />
      <div className="space-y-5 pt-4">
        <div className="h-4 w-28 rounded bg-blush" />
        <div className="h-14 w-3/4 rounded bg-blush" />
        <div className="h-6 w-24 rounded bg-blush" />
      </div>
    </div>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}
