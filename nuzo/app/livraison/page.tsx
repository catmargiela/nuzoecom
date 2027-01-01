import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/policy-page";
import { formatPrice } from "@/lib/format";
import { getShopSettings } from "@/lib/settings/live";

export const metadata: Metadata = { title: "Livraison" };

export default async function ShippingPolicyPage() {
  const { contactEmail, shippingCents, deliveryDays, freeShippingFromCents } = await getShopSettings();
  return (
    <PolicyPage title="Livraison" updated="31 décembre 2026">
      <h2>Pays livrés</h2>
      <p>Nous livrons en France métropolitaine, en Belgique, au Luxembourg et à Monaco.</p>
      <h2>Frais de livraison</h2>
      <p>
        {shippingCents === 0
          ? "La livraison suivie est offerte."
          : `La livraison suivie coûte ${formatPrice(shippingCents)} par commande, quel que soit le nombre d’articles.`}{" "}
        {shippingCents > 0 && freeShippingFromCents !== null
          ? `Elle est offerte dès ${formatPrice(freeShippingFromCents)} d’articles, réduction déduite. `
          : null}
        Le montant exact est affiché avant le paiement.
      </p>
      <h2>Délais</h2>
      <p>
        Comptez {deliveryDays.min} à {deliveryDays.max} jours ouvrés entre la confirmation du paiement et la
        livraison. Nos articles sont expédiés depuis l’entrepôt de notre fournisseur, d’où ce délai.
      </p>
      <h2>Suivi</h2>
      <p>
        Dès l’expédition, le numéro de suivi apparaît dans votre espace, rubrique « Mes commandes », et vous recevez une
        notification.
      </p>
      <h2>Colis en retard ou abîmé</h2>
      <p>
        Si votre colis n’est pas arrivé 30 jours après la commande, ou s’il arrive abîmé, écrivez-nous depuis
        « Nous contacter » ou à {contactEmail} : nous trouvons une solution, renvoi ou remboursement.
      </p>
    </PolicyPage>
  );
}
