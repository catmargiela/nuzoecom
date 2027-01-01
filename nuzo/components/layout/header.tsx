import Link from "next/link";
import { getShopNavigation, type ShopNavigation } from "@/lib/catalog/navigation";
import { routes } from "@/lib/routes";
import { HeaderLogo } from "../brand/logo";
import { CartButton } from "../cart/cart-button";
import { HomeIcon } from "../ui/icons";
import { AccountMenuSlot } from "./account-menu-slot";
import { MobileMenu } from "./mobile-menu";
import { NavDropdown } from "./nav-dropdown";

const NAV_LINK_CLASS = "py-2 text-[1.05rem] transition-colors hover:text-mauve-deep";

/** Second row of the header, on large screens: the main navigation, centred. */
function MainNavigation({ shop, collections, newArrivals }: ShopNavigation) {
  return (
    <nav aria-label="Navigation principale" className="hidden border-t border-line/50 lg:block">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-center gap-12 px-10">
        <NavDropdown label="Boutique" links={shop} />
        {collections.length > 0 ? <NavDropdown label="Collections" links={collections} /> : null}
        {newArrivals ? (
          <Link href={newArrivals.href} className={NAV_LINK_CLASS}>
            {newArrivals.label}
          </Link>
        ) : null}
        <Link href={routes.about} className={NAV_LINK_CLASS}>
          À propos
        </Link>
      </div>
    </nav>
  );
}

/**
 * Site header in two rows: home, logo and account/cart on top, then the
 * main navigation. On small screens the navigation lives in the burger menu.
 */
export async function Header() {
  const navigation = await getShopNavigation();
  return (
    <header data-site-chrome className="sticky top-0 z-40 border-b border-line/60 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto grid h-[4.75rem] max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-3 sm:px-6 lg:h-[5.5rem] lg:px-10">
        <div className="flex items-center gap-0.5 sm:gap-2">
          <MobileMenu shop={navigation.shop} collections={navigation.collections} />
          <Link
            href={routes.home}
            aria-label="Retour à l’accueil"
            className="hidden size-11 items-center justify-center rounded-full text-[1.45rem] transition-colors hover:bg-blush sm:inline-flex"
          >
            <HomeIcon />
          </Link>
        </div>

        <Link href={routes.home} aria-label="NUZO, retour à l’accueil" className="px-2">
          <HeaderLogo />
        </Link>

        <div className="flex items-center justify-end gap-0.5 sm:gap-2">
          <AccountMenuSlot />
          <CartButton />
        </div>
      </div>
      <MainNavigation {...navigation} />
    </header>
  );
}
