import Image from "next/image";
import Link from "next/link";
import type { adminProducts } from "@/lib/admin/products";
import { routes } from "@/lib/routes";
import { PriceTag } from "../product/price-tag";
import { ADMIN_TABLE, AdminBadge } from "./admin-ui";

type ProductRow = Awaited<ReturnType<typeof adminProducts>>[number];

function stockText(stock: number | undefined): string {
  if (stock === undefined) return "Non suivi";
  return stock === 0 ? "Rupture" : `${stock} en stock`;
}

interface ProductsTableProps {
  products: readonly ProductRow[];
}

export function ProductsTable({ products }: ProductsTableProps) {
  return (
    <table className={ADMIN_TABLE.table}>
      <thead className={ADMIN_TABLE.head}>
        <tr><th>Produit</th><th>Statut</th><th className="max-sm:hidden">Stock</th><th className="max-sm:hidden">Prix</th></tr>
      </thead>
      <tbody className={ADMIN_TABLE.body}>
        {products.map((product) => (
          <tr key={product.slug} className={ADMIN_TABLE.row}>
            <td className={ADMIN_TABLE.linkCell}>
              <div className="flex items-center gap-3">
                <Image src={product.image} alt="" width={40} height={40} className="size-10 shrink-0 rounded-[10px] border border-line object-cover" />
                <span>
                  <Link href={routes.adminProduct(product.slug)} className={ADMIN_TABLE.rowLink}>{product.name}</Link>
                  <span className={`block text-xs sm:hidden ${product.stock === 0 ? "text-[#8a2c26]" : "text-ink-soft"}`}>{stockText(product.stock)}</span>
                </span>
              </div>
            </td>
            <td>
              <span className="flex flex-wrap gap-1">
                {product.hidden ? <AdminBadge>Masqué</AdminBadge> : <AdminBadge tone="success">En ligne</AdminBadge>}
                {product.isNew ? <AdminBadge tone="info">Nouveauté</AdminBadge> : null}
              </span>
            </td>
            <td className={`max-sm:hidden ${product.stock === 0 ? "text-[#8a2c26]" : ""}`}>{stockText(product.stock)}</td>
            <td className="max-sm:hidden"><PriceTag product={product} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
