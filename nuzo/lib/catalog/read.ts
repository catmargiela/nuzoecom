import "server-only";
import { asc } from "drizzle-orm";
import { catalogCollections, catalogMedia, catalogMemberships, catalogProducts, catalogVariants } from "../db/catalog-schema";
import type { Database } from "../db/client";
import { buildCatalog } from "./build";
import type { Catalog } from "./types";

/** Fresh read of the back office's catalog, no cache: also used at payment time. */
export async function readCatalog(db: Database): Promise<Catalog> {
  // One snapshot: a save in the back office cannot show half of a product.
  const rows = await db.transaction(
    async (tx) => ({
      products: await tx.select().from(catalogProducts).orderBy(asc(catalogProducts.createdAt), asc(catalogProducts.id)),
      variants: await tx.select().from(catalogVariants).orderBy(asc(catalogVariants.position)),
      media: await tx.select().from(catalogMedia).orderBy(asc(catalogMedia.position)),
      collections: await tx.select().from(catalogCollections).orderBy(asc(catalogCollections.createdAt), asc(catalogCollections.id)),
      memberships: await tx.select().from(catalogMemberships).orderBy(asc(catalogMemberships.position)),
    }),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  return buildCatalog(rows);
}
