import type { Metadata } from "next";
import { FavoritesList } from "@/components/account/favorites-list";

export const metadata: Metadata = { title: "Mes favoris", robots: { index: false } };

/** Favourites are kept in this browser, so the page needs no sign-in. */
export default function FavoritesPage() {
  return (
    <section aria-labelledby="favorites-title">
      <h2 id="favorites-title" className="font-display text-4xl italic">Mes favoris</h2>
      <div className="mt-8">
        <FavoritesList />
      </div>
    </section>
  );
}
