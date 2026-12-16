import type { Metadata } from "next";
import { RecentlyViewedList } from "@/components/account/recently-viewed-list";

export const metadata: Metadata = { title: "Récemment vus", robots: { index: false } };

/** History is kept in this browser only, so the page needs no sign-in. */
export default function RecentlyViewedPage() {
  return (
    <section aria-labelledby="recent-title">
      <h2 id="recent-title" className="font-display text-4xl italic">Récemment vus</h2>
      <p className="mt-2 text-ink-soft">Les produits que vous avez consultés sur cet appareil.</p>
      <div className="mt-8">
        <RecentlyViewedList />
      </div>
    </section>
  );
}
