import type { Product } from "@/lib/catalog/types";
import { ProductCard } from "./product-card";

interface ProductGridProps {
  products: readonly Product[];
  className?: string;
}

export function ProductGrid({ products, className = "" }: ProductGridProps) {
  return (
    <ul className={`grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4 ${className}`}>
      {products.map((product) => (
        <li key={product.slug}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
