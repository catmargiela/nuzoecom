import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutReview, CheckoutSkeleton } from "@/components/checkout/checkout-review";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { getPreferredAddress } from "@/lib/account/addresses";
import { requireAccount } from "@/lib/account/session";
import type { CheckoutDefaults } from "@/components/checkout/address-form";
import { isShippingCountry } from "@/lib/checkout/address";
import { getDb } from "@/lib/db/client";
import { getLoyaltyBalance } from "@/lib/loyalty/queries";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Vérifier ma commande",
  robots: { index: false },
};

/** Ordering requires a Google account, so every order shows up in its owner's space. */
async function SignedInCheckout() {
  const account = await requireAccount(routes.checkout);
  const db = getDb();
  // A database hiccup must not block buying: the form then simply starts empty.
  const saved = db
    ? await getPreferredAddress(db, account.email).catch((cause: unknown) => {
        console.error("[checkout] Saved address unavailable:", cause instanceof Error ? cause.name : "unknown error");
        return null;
      })
    : null;
  const defaults: CheckoutDefaults = saved
    ? {
        email: account.email,
        firstName: saved.firstName,
        lastName: saved.lastName,
        phone: saved.phone,
        line1: saved.line1,
        line2: saved.line2 ?? "",
        postalCode: saved.postalCode,
        city: saved.city,
        country: isShippingCountry(saved.country) ? saved.country : undefined,
      }
    : { email: account.email };
  // Without the balance, the reward option is simply not offered.
  const loyaltyPoints = db
    ? await getLoyaltyBalance(db, account.email).catch((cause: unknown) => {
        console.error("[checkout] Loyalty balance unavailable:", cause instanceof Error ? cause.name : "unknown error");
        return null;
      })
    : null;
  return <CheckoutReview defaults={defaults} loyaltyPoints={loyaltyPoints} />;
}

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-14">
      <Breadcrumb items={[{ label: "Accueil", href: routes.home }, { label: "Vérifier ma commande" }]} />
      <p className="eyebrow mt-8">Étape 1 sur 2 · Vérification</p>
      <h1 className="mt-3 font-display text-5xl italic">Vérifier ma commande</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">
        Relisez vos articles et indiquez où vous livrer. Le paiement se fait ensuite sur la page sécurisée Stripe.
      </p>
      <div className="mt-10">
        <Suspense fallback={<CheckoutSkeleton />}>
          <SignedInCheckout />
        </Suspense>
      </div>
    </div>
  );
}
