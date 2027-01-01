import type { Metadata } from "next";
import { PolicyPage, ToComplete } from "@/components/legal/policy-page";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { getShopSettings } from "@/lib/settings/live";

export const metadata: Metadata = { title: "Retours et remboursements" };

export default async function ReturnsPolicyPage() {
  const { contactEmail } = await getShopSettings();
  return (
    <PolicyPage title="Retours et remboursements" updated="31 décembre 2026">
      <h2>14 jours pour changer d’avis</h2>
      <p>
        Vous disposez de 14 jours à compter de la réception de votre commande pour nous la retourner, sans avoir à vous
        justifier (droit de rétractation, articles L221-18 et suivants du Code de la consommation).
      </p>
      <h2>Comment faire</h2>
      <ul>
        <li>
          Prévenez-nous depuis « Nous contacter » (sujet « Un retour ou un remboursement »), à {contactEmail}, ou avec le{" "}
          <Link href={routes.terms}>formulaire de rétractation</Link> des conditions générales de vente, en indiquant votre
          numéro de commande. Pour une commande livrée, vous pouvez aussi demander le retour depuis la commande, dans
          « Mes commandes ».
        </li>
        <li>Renvoyez les articles dans les 14 jours suivant votre demande, complets et dans leur emballage d’origine, à l’adresse : <ToComplete>adresse de retour en France</ToComplete>.</li>
        <li>Les frais de retour sont à votre charge, sauf article défectueux ou erreur de notre part.</li>
      </ul>
      <h2>Remboursement</h2>
      <p>
        Nous vous remboursons le prix des articles et les frais de livraison initiaux au plus tard 14 jours après votre
        demande, avec le moyen de paiement utilisé. Nous pouvons attendre d’avoir reçu les articles, ou la preuve de leur
        envoi, avant de rembourser.
      </p>
      <h2>Article défectueux</h2>
      <p>
        Tous nos articles bénéficient de la garantie légale de conformité de 2 ans (articles L217-3 et suivants du Code
        de la consommation) et de la garantie des vices cachés (articles 1641 et suivants du Code civil). Envoyez-nous une
        photo du défaut : nous remplaçons ou remboursons l’article, frais de retour compris.
      </p>
    </PolicyPage>
  );
}
