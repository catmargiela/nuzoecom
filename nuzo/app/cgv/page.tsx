import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, ToComplete } from "@/components/legal/policy-page";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Conditions générales de vente" };

export default function TermsPage() {
  return (
    <PolicyPage title="Conditions générales de vente" updated="16 décembre 2026">
      <h2>1. Objet</h2>
      <p>
        Ces conditions régissent les ventes conclues sur ce site entre {SITE.name} (
        <ToComplete>raison sociale, SIRET, adresse</ToComplete>) et toute personne physique agissant en tant que
        consommateur.
      </p>
      <h2>2. Commande</h2>
      <p>
        La commande nécessite un compte Google. Elle est confirmée après la vérification de vos coordonnées et le
        paiement. Elle reste ensuite visible dans votre espace, rubrique « Mes commandes ».
      </p>
      <h2>3. Prix et paiement</h2>
      <p>
        Les prix sont indiqués en euros toutes taxes comprises, hors frais de livraison ({formatPrice(SITE.standardShippingCents)}
        par commande). Le paiement se fait par carte sur la page sécurisée de Stripe et est débité à la commande.
      </p>
      <h2>4. Livraison</h2>
      <p>
        Les conditions et délais sont détaillés sur la page <Link href={routes.shippingPolicy}>Livraison</Link>.
        À défaut de livraison sous 30 jours, vous pouvez annuler la commande et être remboursé.
      </p>
      <h2>5. Droit de rétractation</h2>
      <p>
        Vous disposez de 14 jours à compter de la réception pour vous rétracter. Les modalités figurent sur la page{" "}
        <Link href={routes.returnsPolicy}>Retours et remboursements</Link>.
      </p>
      <h2>6. Garanties</h2>
      <p>
        Les articles bénéficient de la garantie légale de conformité (articles L217-3 et suivants du Code de la
        consommation) et de la garantie des vices cachés (articles 1641 et suivants du Code civil).
      </p>
      <h2>7. Données personnelles</h2>
      <p>
        Voir la page <Link href={routes.privacyPolicy}>Confidentialité et cookies</Link>.
      </p>
      <h2>8. Litiges</h2>
      <p>
        En cas de difficulté, écrivez-nous d’abord à {SITE.email}. À défaut d’accord, vous pouvez recourir gratuitement
        au médiateur de la consommation : <ToComplete>nom et site du médiateur</ToComplete>. Le droit français
        s’applique.
      </p>
    </PolicyPage>
  );
}
