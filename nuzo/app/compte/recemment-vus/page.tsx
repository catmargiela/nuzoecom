import type { Metadata } from "next";
import Link from "next/link";
import { ACCOUNT_LINK, AccountTitle } from "@/components/account/account-ui";
import { RecentlyViewedList } from "@/components/account/recently-viewed-list";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Récemment vus", robots: { index: false } };

/** History is kept in this browser only, so the page needs no sign-in. */
export default function RecentlyViewedPage() {
  return (
    <>
      <AccountTitle
        lead="Les produits que vous avez consultés sur cet appareil."
        actions={
          <Link href={routes.favorites} className={ACCOUNT_LINK}>
            Mes favoris
          </Link>
        }
      >
        Récemment vus
      </AccountTitle>
      <RecentlyViewedList />
    </>
  );
}
