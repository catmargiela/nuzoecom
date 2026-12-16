"use client";

import { syncWishlistAction } from "@/lib/wishlist/sync-action";
import { readWishlist, toggleWishlist, useWishlist } from "@/lib/wishlist/wishlist-store";
import { HeartIcon } from "../ui/icons";

interface WishlistButtonProps {
  slug: string;
  name: string;
  variant?: "floating" | "outline";
  className?: string;
}

const VARIANTS = {
  floating: "size-10 bg-ivory/80 backdrop-blur-sm hover:bg-ivory",
  outline: "size-[3.25rem] border border-line hover:border-mauve",
} as const;

export function WishlistButton({ slug, name, variant = "floating", className = "" }: WishlistButtonProps) {
  const saved = useWishlist().includes(slug);

  return (
    <button
      type="button"
      aria-label={`Favori : ${name}`}
      aria-pressed={saved}
      onClick={() => {
        toggleWishlist(slug);
        // Signed-in customers' favourites are mirrored to their account; ignored otherwise.
        syncWishlistAction(readWishlist()).catch((cause: unknown) => {
          console.warn("[wishlist] sync failed", cause instanceof Error ? cause.name : cause);
        });
      }}
      className={`inline-flex items-center justify-center rounded-full text-[1.3rem] text-ink transition-colors ${VARIANTS[variant]} ${className}`}
    >
      <HeartIcon
        className={`transition-[fill,color] duration-300 ${saved ? "fill-mauve text-mauve" : ""}`}
      />
    </button>
  );
}
