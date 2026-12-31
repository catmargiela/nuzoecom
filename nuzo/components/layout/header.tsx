import Link from "next/link";
import { COLLECTION_LINKS, routes, SHOP_LINKS } from "@/lib/routes";
import { HeaderLogo } from "../brand/logo";
import { CartButton } from "../cart/cart-button";
import { HomeIcon } from "../ui/icons";
import { AccountMenuSlot } from "./account-menu-slot";
import { MobileMenu } from "./mobile-menu";
import { NavDropdown } from "./nav-dropdown";
import { SearchDialog } from "./search-dialog";

const NAV_LINK_CLASS = "py-2 text-[1.05rem] transition-colors hover:text-mauve-deep";

/** Second row of the header, on large screens: the main navigation, centred. */
function MainNavigation() {
  return (
    <nav aria-label="Navigation principale" className="hidden border-t border-line/50 lg:block">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-center gap-12 px-10">
        <NavDropdown label="Boutique" links={SHOP_LINKS} />
        <NavDropdown label="Collections" links={COLLECTION_LINKS} />
        <Link href={routes.collection("nouveautes")} className={NAV_LINK_CLASS}>
          Nouveautés
        </Link>
        <Link href={routes.about} className={NAV_LINK_CLASS}>
          À propos
        </Link>
      </div>
    </nav>
  );
}

/**
 * Site header in two rows: search, logo and account/cart on top, then the
 * main navigation. On small screens the navigation lives in the burger menu, and
 * on phones the search is a full-width field under the logo.
 */
export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto grid h-[4.25rem] max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-3 sm:h-[4.75rem] sm:px-6 lg:h-[5.5rem] lg:px-10">
        <div className="flex items-center gap-0.5 sm:gap-2">
          <MobileMenu />
          <Link
            href={routes.home}
            aria-label="Retour à l’accueil"
            className="hidden size-11 items-center justify-center rounded-full text-[1.45rem] transition-colors hover:bg-blush sm:inline-flex"
          >
            <HomeIcon />
          </Link>
          <SearchDialog trigger="icon" />
        </div>

        <Link href={routes.home} aria-label="NUZO, retour à l’accueil" className="px-2">
          <HeaderLogo />
        </Link>

        <div className="flex items-center justify-end gap-0.5 sm:gap-2">
          <AccountMenuSlot />
          <CartButton />
        </div>
      </div>
      <div className="px-4 pb-3 sm:hidden">
        <SearchDialog trigger="field" />
      </div>
      <MainNavigation />
    </header>
  );
}
