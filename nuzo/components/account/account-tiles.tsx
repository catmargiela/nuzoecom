"use client";

import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { routes } from "@/lib/routes";
import { useWishlist } from "@/lib/wishlist/wishlist-store";
import { useProductLookup } from "../catalog/catalog-provider";
import { BellIcon, BoxIcon, HeartIcon } from "../ui/icons";
import { ACCOUNT_PANEL } from "./account-ui";

interface TileProps {
  href: string;
  label: string;
  value: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

function Tile({ href, label, value, Icon }: TileProps) {
  return (
    <li>
      <Link
        href={href}
        className={`flex h-full flex-col items-center gap-2 px-2 py-4 text-center transition-colors hover:text-mauve-deep sm:flex-row sm:gap-4 sm:px-5 sm:text-left ${ACCOUNT_PANEL}`}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-xl text-mauve sm:size-12">
          <Icon aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-2xl leading-none tabular-nums sm:text-3xl">{value}</span>
          <span className="mt-1 block text-sm leading-tight text-ink-soft sm:text-base">{label}</span>
        </span>
      </Link>
    </li>
  );
}

interface AccountTilesProps {
  orderCount: number;
  unreadCount: number;
}

/** Three figures at the top of the account, each opening its page. Favourites live in the browser. */
export function AccountTiles({ orderCount, unreadCount }: AccountTilesProps) {
  const lookup = useProductLookup();
  const favourites = useWishlist().filter((slug) => lookup(slug)).length;
  const hydrated = useHydrated();
  return (
    <ul className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:gap-5">
      <Tile href={routes.orders} label={orderCount > 1 ? "Commandes" : "Commande"} value={String(orderCount)} Icon={BoxIcon} />
      <Tile href={routes.favorites} label={favourites > 1 ? "Favoris" : "Favori"} value={hydrated ? String(favourites) : "–"} Icon={HeartIcon} />
      <Tile
        href={routes.notifications}
        label={unreadCount > 1 ? "Notifications" : "Notification"}
        value={String(unreadCount)}
        Icon={BellIcon}
      />
    </ul>
  );
}
