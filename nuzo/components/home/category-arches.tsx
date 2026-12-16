import Image from "next/image";
import Link from "next/link";
import { CATEGORIES, COLLECTIONS } from "@/lib/catalog/categories";
import { routes } from "@/lib/routes";

const TILES = [
  ...CATEGORIES.map((category) => ({
    label: category.name,
    href: routes.category(category.slug),
    image: category.image,
  })),
  ...COLLECTIONS.filter((collection) => collection.slug === "nouveautes").map((collection) => ({
    label: collection.name,
    href: routes.collection(collection.slug),
    image: collection.image,
  })),
];

export function CategoryArches() {
  return (
    <section aria-label="Nos univers" className="mx-auto max-w-6xl px-5 pt-12 lg:px-10 lg:pt-14">
      <ul className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
        {TILES.map((tile) => (
          <li key={tile.href}>
            <Link href={tile.href} className="group flex flex-col items-center text-center">
              <span className="relative block aspect-[180/156] w-full max-w-[13.5rem] overflow-hidden rounded-t-full bg-petal">
                <Image
                  src={tile.image}
                  alt=""
                  fill
                  placeholder="blur"
                  sizes="(min-width: 768px) 216px, 45vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </span>
              <span className="mt-4 font-display text-[1.4rem] leading-none">{tile.label}</span>
              <span
                aria-hidden="true"
                className="mt-3.5 h-px w-10 bg-line transition-all duration-500 group-hover:w-16 group-hover:bg-mauve"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
