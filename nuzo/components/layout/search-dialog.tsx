"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatPrice, pluralize } from "@/lib/format";
import { routes } from "@/lib/routes";
import { searchProducts } from "@/lib/search";
import { useLiveProducts } from "../catalog/catalog-provider";
import { IconButton } from "../ui/icon-button";
import { CloseIcon, SearchIcon } from "../ui/icons";
import { Sheet } from "../ui/sheet";

export function SearchDialog() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const products = useLiveProducts();
  const results = useMemo(() => searchProducts(products, query), [products, query]);
  const close = (): void => setOpen(false);

  return (
    <>
      <IconButton label="Rechercher" onClick={() => setOpen(true)}>
        <SearchIcon />
      </IconButton>
      <Sheet open={open} onClose={close} side="top" label="Recherche">
        <div className="bg-ivory shadow-[0_20px_50px_-30px_rgba(90,50,54,0.5)]">
          <div className="mx-auto max-w-3xl px-5 py-6 sm:py-8">
            <form
              role="search"
              onSubmit={(event) => event.preventDefault()}
              className="flex items-center gap-3 border-b border-ink/25 pb-3 transition-colors focus-within:border-mauve"
            >
              <SearchIcon className="shrink-0 text-2xl text-ink-soft" />
              <label htmlFor="site-search" className="sr-only">
                Rechercher un produit
              </label>
              <input
                id="site-search"
                type="search"
                autoFocus
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Un rangement, un miroir…"
                className="min-w-0 flex-1 bg-transparent font-display text-2xl placeholder:text-ink-soft/80 focus-visible:outline-none sm:text-3xl"
              />
              <IconButton label="Fermer la recherche" onClick={close}>
                <CloseIcon />
              </IconButton>
            </form>
            <p className="eyebrow mt-6" aria-live="polite">
              {query.trim() ? pluralize(results.length, "résultat") : "Suggestions"}
            </p>
            {results.length === 0 ? (
              <p className="mt-4 text-ink-soft italic">Aucun produit ne correspond à votre recherche.</p>
            ) : (
              <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                {results.map((product) => (
                  <li key={product.slug}>
                    <Link
                      href={routes.product(product.slug)}
                      onClick={close}
                      className="flex items-center gap-4 rounded-[4px] p-2 transition-colors hover:bg-blush"
                    >
                      <span className="relative size-16 shrink-0 overflow-hidden rounded-[3px] bg-blush">
                        <Image src={product.image} alt="" fill sizes="64px" className="object-cover" />
                      </span>
                      <span className="flex flex-col">
                        <span className="font-display text-xl leading-tight">{product.name}</span>
                        <span className="text-ink-soft tabular-nums">{formatPrice(product.priceCents)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
