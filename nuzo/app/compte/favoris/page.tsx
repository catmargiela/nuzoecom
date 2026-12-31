import type { Metadata } from "next";
import Link from "next/link";
import { ACCOUNT_LINK, AccountTitle } from "@/components/account/account-ui";
import { FavoritesList } from "@/components/account/favorites-list";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mes favoris", robots: { index: false } };

/** Favourites are kept in this browser, so the page needs no sign-in. */
export default function FavoritesPage() {
  return (
    <>
      <AccountTitle
        actions={
          <Link href={routes.recentlyViewed} className={ACCOUNT_LINK}>
            Récemment vus
          </Link>
        }
      >
        Mes favoris
      </AccountTitle>
      <FavoritesList />
    </>
  );
}
