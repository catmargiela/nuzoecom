import { Suspense } from "react";
import { AccountNav, AccountNavList, SignOutButton } from "@/components/account/account-nav";

/** Account area: a row of tabs, then the chosen section on a soft background with white-ish cards. */
export default function AccountLayout({ children }: LayoutProps<"/compte">) {
  return (
    <div className="bg-blush/45">
      <div className="border-b border-line bg-ivory">
        <div className="mx-auto flex max-w-6xl items-center gap-8 lg:px-10">
          {/* Dynamic pages are not prerendered with a path: show the tabs unmarked meanwhile. */}
          <Suspense fallback={<AccountNavList pathname={null} />}>
            <AccountNav />
          </Suspense>
          <SignOutButton className="hidden shrink-0 lg:block" />
        </div>
      </div>
      <div className="mx-auto min-h-[60vh] max-w-6xl px-5 py-10 lg:px-10 lg:py-14">
        {children}
        <SignOutButton className="mt-12 text-center lg:hidden" />
      </div>
    </div>
  );
}
