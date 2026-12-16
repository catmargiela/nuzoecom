import type { Metadata } from "next";
import Link from "next/link";
import { ArchMark } from "@/components/brand/logo";
import { OpenCartButton } from "@/components/cart/open-cart-button";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Paiement interrompu",
  robots: { index: false },
};

export default function OrderCancelledPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
      <ArchMark className="h-20 w-auto text-ink" />
      <p className="eyebrow mt-8">Paiement interrompu</p>
      <h1 className="mt-4 font-display text-5xl italic">Rien n’a été débité.</h1>
      <p className="mt-4 text-lg text-ink-soft">
        Votre panier vous attend tel que vous l’avez laissé. Reprenez quand vous le souhaitez.
      </p>
      <OpenCartButton label="Revoir mon panier" className="mt-9" />
      <Link href={routes.shop} className="mt-5 text-mauve-deep underline-offset-4 hover:underline">
        Retour à la boutique
      </Link>
    </div>
  );
}
