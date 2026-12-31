import Link from "next/link";
import type { SavedAddress } from "@/lib/account/addresses";
import type { OrderWithItems } from "@/lib/orders/queries";
import { FREE_SHIPPING_POINTS } from "@/lib/loyalty/rules";
import { routes } from "@/lib/routes";
import { ButtonLink } from "../ui/button";
import { BellIcon, ChevronRightIcon, HeadsetIcon, HeartIcon, TruckIcon } from "../ui/icons";
import { ACCOUNT_LINK, AccountCard } from "./account-ui";
import { OrderCard } from "./order-card";

const SHORTCUTS = [
  { label: "Mes notifications", href: routes.notifications, Icon: BellIcon },
  { label: "Mes favoris", href: routes.favorites, Icon: HeartIcon },
  { label: "Retours et remboursements", href: routes.returnsPolicy, Icon: TruckIcon },
  { label: "Nous contacter", href: routes.contact, Icon: HeadsetIcon },
] as const;

interface LoyaltyCardProps {
  balance: number;
}

function LoyaltyCard({ balance }: LoyaltyCardProps) {
  const missing = Math.max(FREE_SHIPPING_POINTS - balance, 0);
  const progress = Math.min(Math.max(balance, 0) / FREE_SHIPPING_POINTS, 1);
  return (
    <AccountCard title="Ma fidélité" link={{ href: routes.loyalty, label: "Détail" }}>
      <p className="font-display text-4xl">
        {balance} <span className="text-2xl">point{Math.abs(balance) > 1 ? "s" : ""}</span>
      </p>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-shell">
        <div className="h-full rounded-full bg-mauve" style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="mt-3 text-ink-soft">
        {missing === 0
          ? "La livraison de votre prochaine commande peut être offerte."
          : `Encore ${missing} point${missing > 1 ? "s" : ""} pour la livraison offerte.`}
      </p>
    </AccountCard>
  );
}

interface ProfileCardProps {
  fullName: string;
  email: string;
  address: SavedAddress | null;
}

function ProfileCard({ fullName, email, address }: ProfileCardProps) {
  return (
    <AccountCard title="Mon profil" link={{ href: routes.profile, label: "Modifier" }}>
      {fullName ? <p>{fullName}</p> : null}
      <p className="wrap-anywhere text-ink-soft">{email}</p>
      <div className="mt-4 border-t border-line pt-4">
        <h3 className="text-sm text-ink-soft">Adresse de livraison</h3>
        {address ? (
          <address className="mt-1 not-italic">
            {address.line1}
            {address.line2 ? `, ${address.line2}` : ""}
            <br />
            {address.postalCode} {address.city}
          </address>
        ) : null}
        <Link href={address ? routes.addresses : `${routes.addresses}?ajouter=1`} className={`mt-1 inline-block ${ACCOUNT_LINK}`}>
          {address ? "Gérer mes adresses" : "Ajouter une adresse"}
        </Link>
      </div>
    </AccountCard>
  );
}

function FirstOrder() {
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-[6px] border border-line bg-ivory px-6 py-14 text-center">
      <p className="font-display text-3xl italic">Votre première commande vous attend.</p>
      <p className="mt-2 max-w-sm text-ink-soft">Son suivi et ses articles s’afficheront ici.</p>
      <ButtonLink href={routes.shop} className="mt-6">
        Découvrir la boutique
      </ButtonLink>
    </div>
  );
}

interface AccountHomeProps extends ProfileCardProps {
  latestOrder: OrderWithItems | null;
  balance: number;
}

/** Account home: the latest order first, then points, profile and shortcuts. */
export function AccountHome({ latestOrder, balance, ...profile }: AccountHomeProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="-mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 lg:col-span-2">
        <h2 className="font-display text-3xl">{latestOrder ? "Ma dernière commande" : "Mes commandes"}</h2>
        {latestOrder ? (
          <Link href={routes.orders} className={ACCOUNT_LINK}>
            Toutes mes commandes
          </Link>
        ) : null}
      </div>
      {latestOrder ? <OrderCard order={latestOrder} headingLevel="h3" withProgress /> : <FirstOrder />}
      <div className="space-y-6">
        <LoyaltyCard balance={balance} />
        <ProfileCard {...profile} />
      </div>
      <Shortcuts />
    </div>
  );
}

function Shortcuts() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-4">
      {SHORTCUTS.map(({ label, href, Icon }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex items-center gap-3 rounded-[6px] border border-line bg-ivory px-5 py-4 transition-colors hover:border-mauve hover:text-mauve-deep"
          >
            <Icon aria-hidden="true" className="shrink-0 text-xl text-mauve" />
            <span className="flex-1">{label}</span>
            <ChevronRightIcon aria-hidden="true" className="text-ink-soft" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
