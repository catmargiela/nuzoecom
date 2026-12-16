import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/policy-page";
import { formatPrice } from "@/lib/format";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Livraison" };

export default function ShippingPolicyPage() {
  return (
    <PolicyPage title="Livraison" updated="16 décembre 2026">
      <h2>Pays livrés</h2>
      <p>Nous livrons en France métropolitaine, en Belgique, au Luxembourg et à Monaco.</p>
      <h2>Frais de livraison</h2>
      <p>
        La livraison suivie coûte {formatPrice(SITE.standardShippingCents)} par commande, quel que soit le nombre
        d’articles. Le montant exact est affiché avant le paiement.
      </p>
      <h2>Délais</h2>
      <p>
        Comptez {SITE.deliveryDays.min} à {SITE.deliveryDays.max} jours ouvrés entre la confirmation du paiement et la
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
        « Nous contacter » ou à {SITE.email} : nous trouvons une solution, renvoi ou remboursement.
      </p>
    </PolicyPage>
  );
}
