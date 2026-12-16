import Link from "next/link";
import { CATEGORIES } from "@/lib/catalog/categories";
import { routes } from "@/lib/routes";

const FILTERS = [
  { label: "Tout", href: routes.shop },
  ...CATEGORIES.map((category) => ({ label: category.name, href: routes.category(category.slug) })),
  { label: "Nouveautés", href: routes.collection("nouveautes") },
];

export function CatalogFilter({ activeHref }: { activeHref: string }) {
  return (
    <nav aria-label="Filtrer par univers">
      <ul className="flex flex-wrap justify-center gap-2.5">
        {FILTERS.map((filter) => {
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
