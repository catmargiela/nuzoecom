"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { formatPrice, pluralize } from "@/lib/format";
import { routes } from "@/lib/routes";
import { searchProducts } from "@/lib/search";
import { useLiveProducts } from "../catalog/catalog-provider";
import { IconButton } from "../ui/icon-button";
import { CloseIcon, SearchIcon } from "../ui/icons";
import { Sheet } from "../ui/sheet";

const PLACEHOLDER = "Un rangement, un miroir…";

interface SearchDialogProps {
  /** What opens the search: a round icon, or a full-width field (phones). */
  trigger: "icon" | "field";
}

/** Product search. The two triggers are shown at different screen widths. */
export function SearchDialog({ trigger }: SearchDialogProps) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const products = useLiveProducts();
  const results = useMemo(() => searchProducts(products, query), [products, query]);
  const close = (): void => setOpen(false);

  return (
    <>
      {trigger === "icon" ? (
        <IconButton label="Rechercher" onClick={() => setOpen(true)} className="max-sm:hidden">
          <SearchIcon />
        </IconButton>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className="flex h-11 w-full items-center gap-3 rounded-full border border-line bg-ivory px-4 text-left text-ink-soft transition-colors hover:border-mauve"
        >
          <SearchIcon className="shrink-0 text-xl" />
          <span className="sr-only">Rechercher : </span>
          {PLACEHOLDER}
        </button>
      )}
      <Sheet open={open} onClose={close} side="top" label="Recherche">
        <div className="bg-ivory shadow-[0_20px_50px_-30px_rgba(90,50,54,0.5)]">
          <div className="mx-auto max-w-3xl px-4 pt-3 pb-5 sm:px-5 sm:py-8">
            <form
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                // Results are live: the phone's "search" key only puts the keyboard away.
                if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              }}
              className="flex items-center gap-1 sm:gap-3 sm:border-b sm:border-ink/25 sm:pb-3 sm:transition-colors sm:focus-within:border-mauve"
            >
              <div className="flex h-12 min-w-0 flex-1 items-center gap-3 max-sm:rounded-full max-sm:border max-sm:border-line max-sm:bg-cream max-sm:px-4 max-sm:focus-within:border-mauve">
                <SearchIcon className="shrink-0 text-xl text-ink-soft sm:text-2xl" />
                <label htmlFor={inputId} className="sr-only">
                  Rechercher un produit
                </label>
                <input
                  id={inputId}
                  type="search"
                  autoFocus
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  enterKeyHint="search"
                  placeholder={PLACEHOLDER}
                  className="min-w-0 flex-1 bg-transparent text-lg placeholder:text-ink-soft/80 focus-visible:outline-none sm:font-display sm:text-3xl [&::-webkit-search-cancel-button]:hidden"
                />
              </div>
              <IconButton label="Fermer la recherche" onClick={close}>
                <CloseIcon />
              </IconButton>
            </form>
            <p className="eyebrow mt-5 sm:mt-6" aria-live="polite">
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
