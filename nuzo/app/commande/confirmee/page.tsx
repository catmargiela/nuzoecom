import type { Metadata } from "next";
import { Suspense } from "react";
import { ArchMark } from "@/components/brand/logo";
import { ClearCart } from "@/components/cart/clear-cart";
import { ButtonLink } from "@/components/ui/button";
import { getOrderConfirmation } from "@/lib/checkout/orders";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { getShopSettings } from "@/lib/settings/live";

export const metadata: Metadata = {
  title: "Commande confirmée",
  robots: { index: false },
};

type Props = PageProps<"/commande/confirmee">;

async function Confirmation({ searchParams }: Pick<Props, "searchParams">) {
  const { contactEmail } = await getShopSettings();
  const order = await getOrderConfirmation((await searchParams).session_id);

  if (!order) {
    return (
      <>
        <h1 className="mt-4 font-display text-5xl italic">Commande introuvable.</h1>
        <p className="mt-4 text-lg text-ink-soft">
          Nous ne retrouvons pas cette commande. Si un montant a été prélevé, écrivez-nous à{" "}
          <a href={`mailto:${contactEmail}`} className="text-mauve-deep underline underline-offset-4">
            {contactEmail}
          </a>
          , nous vérifions tout de suite.
        </p>
      </>
    );
  }

  return (
    <>
      <ClearCart />
      <h1 className="mt-4 font-display text-5xl italic">
        Merci{order.firstName ? ` ${order.firstName}` : ""} !
      </h1>
      <p className="mt-4 text-lg text-ink-soft">
        {order.paid
          ? `Votre commande de ${formatPrice(order.totalCents)} est confirmée. Nous la préparons avec soin.`
          : `Votre commande de ${formatPrice(order.totalCents)} est enregistrée. Nous l’expédierons dès la confirmation du paiement.`}
      </p>
      {order.email ? (
        <p className="mt-3 text-ink-soft">
          Le récapitulatif est envoyé à <strong className="font-semibold text-ink">{order.email}</strong>.
        </p>
      ) : null}
    </>
  );
}

function ConfirmationSkeleton() {
  return (
    <div aria-hidden="true" className="mt-4 flex w-full flex-col items-center gap-4">
      <div className="h-12 w-2/3 animate-pulse rounded-[3px] bg-shell" />
      <div className="h-5 w-full animate-pulse rounded-[3px] bg-shell/70" />
    </div>
  );
}

export default function OrderConfirmedPage({ searchParams }: Props) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
      <ArchMark className="h-20 w-auto text-ink" />
      <p className="eyebrow mt-8">Votre commande</p>
      <Suspense fallback={<ConfirmationSkeleton />}>
        <Confirmation searchParams={searchParams} />
      </Suspense>
      <ButtonLink href={routes.shop} className="mt-9">
        Continuer mes découvertes
      </ButtonLink>
    </div>
  );
}
