import Link from "next/link";
import { NEW_ARRIVALS } from "@/lib/catalog/categories";
import { getCatalog } from "@/lib/catalog/live";
import { collectionHref, routes } from "@/lib/routes";

export async function CatalogFilter({ activeHref }: { activeHref: string }) {
  const { collections } = await getCatalog();
  const filters = [
    { label: "Tout", href: routes.shop },
    ...collections
      .filter((collection) => collection.isCategory || collection.slug === NEW_ARRIVALS)
      .map((collection) => ({ label: collection.name, href: collectionHref(collection) })),
  ];
  return (
    <nav aria-label="Filtrer par univers">
      <ul className="flex flex-wrap justify-center gap-2.5">
        {filters.map((filter) => {
          const active = filter.href === activeHref;
          return (
            <li key={filter.href}>
              <Link
                href={filter.href}
                aria-current={active ? "page" : undefined}
                className={`inline-block rounded-full border px-5 py-2 transition-colors ${
                  active
                    ? "border-mauve bg-mauve text-ivory"
                    : "border-line hover:border-mauve hover:text-mauve-deep"
                }`}
              >
                {filter.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
