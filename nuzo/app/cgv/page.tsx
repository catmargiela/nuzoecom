import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, ToComplete } from "@/components/legal/policy-page";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { getShopSettings } from "@/lib/settings/live";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Conditions générales de vente" };

export default async function TermsPage() {
  const { contactEmail, shippingCents } = await getShopSettings();
  return (
    <PolicyPage title="Conditions générales de vente" updated="31 décembre 2026">
      <h2>1. Objet</h2>
      <p>
        Ces conditions régissent les ventes conclues sur ce site entre {SITE.name} (
        <ToComplete>raison sociale, SIRET, adresse</ToComplete>) et toute personne physique agissant en tant que
        consommateur.
      </p>
      <h2>2. Produits</h2>
      <p>
        Les caractéristiques essentielles de chaque article (dimensions, matières, coloris) figurent sur sa fiche. Les
        photos sont aussi fidèles que possible ; de légères différences de teinte selon l’écran restent possibles. Les
        offres valent dans la limite des stocks disponibles.
      </p>
      <h2>3. Commande</h2>
      <p>
        La commande nécessite un compte, créé avec votre e-mail ou avec Google. Elle est confirmée après la vérification de vos coordonnées et le
        paiement. Elle reste ensuite visible dans votre espace, rubrique « Mes commandes ».
      </p>
      <h2>4. Prix et paiement</h2>
      <p>
        Les prix sont indiqués en euros toutes taxes comprises, hors frais de livraison
        {shippingCents > 0 ? ` (${formatPrice(shippingCents)} par commande au plus)` : " (offerts)"}. Une réduction ou la livraison
        offerte est déduite avant le paiement. Le paiement se fait par carte sur la page sécurisée de Stripe et est débité à la commande.
      </p>
      <h2>5. Livraison</h2>
      <p>
        Les conditions et délais sont détaillés sur la page <Link href={routes.shippingPolicy}>Livraison</Link>.
        À défaut de livraison sous 30 jours, vous pouvez annuler la commande et être remboursé.
      </p>
      <h2>6. Droit de rétractation</h2>
      <p>
        Vous disposez de 14 jours à compter de la réception pour vous rétracter, sans avoir à vous justifier ni à payer de
        pénalité. Pour l’exercer, informez-nous de votre décision par une déclaration sans ambiguïté, depuis « Nous
        contacter », par e-mail à {contactEmail}, ou avec le formulaire ci-dessous. Renvoyez les articles au plus tard
        14 jours après nous avoir informés ; les frais de retour sont à votre charge. Nous vous remboursons le prix des
        articles et les frais de livraison standard au plus tard 14 jours après votre décision, avec le même moyen de
        paiement ; nous pouvons attendre la réception des articles ou la preuve de leur envoi. Les détails figurent sur la
        page <Link href={routes.returnsPolicy}>Retours et remboursements</Link>.
      </p>
      <h3 className="mt-6 font-display text-2xl">Formulaire de rétractation</h3>
      <p className="text-ink-soft">(à compléter et à renvoyer uniquement si vous souhaitez vous rétracter)</p>
      <div className="mt-3 rounded-[4px] border border-line bg-ivory p-5">
        <p className="!mt-0">
          À l’attention de {SITE.name}, <ToComplete>adresse</ToComplete>, {contactEmail} :
        </p>
        <p>Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous :</p>
        <p>Commandé le … / reçu le …</p>
        <p>Numéro de commande : …</p>
        <p>Nom du consommateur : …</p>
        <p>Adresse du consommateur : …</p>
        <p>Signature du consommateur (uniquement en cas de notification sur papier) : …</p>
        <p>Date : …</p>
      </div>
      <h2>7. Garanties légales</h2>
      <p>
        Vous bénéficiez de la garantie légale de conformité pendant 2 ans à compter de la livraison (articles L217-3 et
        suivants du Code de la consommation). Pendant cette durée, un défaut de conformité est présumé exister au moment
        de la livraison, sans que vous ayez à le prouver. Vous pouvez demander la réparation ou le remplacement de
        l’article, sans frais ; si c’est impossible ou refusé, vous pouvez obtenir une réduction du prix ou
        l’annulation de la vente avec remboursement. Vous bénéficiez aussi de la garantie des vices cachés (articles
        1641 et suivants du Code civil) : vous pouvez alors choisir entre l’annulation de la vente et une réduction du
        prix. Ces garanties s’appliquent indépendamment de tout geste commercial.
      </p>
      <h2>8. Avis clientes</h2>
      <p>
        Seules les clientes ayant reçu un produit peuvent publier un avis, une fois par produit. Les avis sont publiés sans modification, avec le prénom
        et l’initiale du nom ; un avis injurieux, hors sujet ou contenant des données personnelles peut être retiré,
        jamais en raison de sa note.
      </p>
      <h2>9. Données personnelles</h2>
      <p>
        Voir la page <Link href={routes.privacyPolicy}>Confidentialité et cookies</Link>.
      </p>
      <h2>10. Litiges</h2>
      <p>
        En cas de difficulté, écrivez-nous d’abord à {contactEmail}. À défaut d’accord, vous pouvez recourir gratuitement
        au médiateur de la consommation : <ToComplete>nom et site du médiateur</ToComplete>. Le droit français
        s’applique.
      </p>
    </PolicyPage>
  );
}
