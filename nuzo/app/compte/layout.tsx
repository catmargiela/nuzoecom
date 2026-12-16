import { Suspense } from "react";
import { AccountNav, AccountNavList } from "@/components/account/account-nav";
import { WishlistSync } from "@/components/account/wishlist-sync";

/** Account area: sidebar of sections on the left, the chosen section on the right. */
export default function AccountLayout({ children }: LayoutProps<"/compte">) {
  return (
    <>
      <header className="border-b border-line/70 bg-blush/60">
        <div className="mx-auto max-w-7xl px-5 py-10 text-center lg:px-10 lg:py-12">
          <p className="eyebrow">Bienvenue</p>
          <h1 className="mt-3 font-display text-5xl italic">Mon espace</h1>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:px-10 lg:py-16">
        {/* Content first on small screens: the sidebar would push it far down. */}
        <div className="lg:order-2">
          {children}
          {/* Catches favourites saved before signing in or on this device only. */}
          <WishlistSync />
        </div>
        <aside className="border-t border-line pt-10 lg:order-1 lg:border-t-0 lg:pt-0">
          {/* Dynamic pages are not prerendered with a path: show the sidebar unmarked meanwhile. */}
          <Suspense fallback={<AccountNavList pathname={null} />}>
            <AccountNav />
          </Suspense>
        </aside>
      </div>
    </>
  );
}
