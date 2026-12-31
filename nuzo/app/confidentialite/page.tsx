import type { Metadata } from "next";
import { PolicyPage, ToComplete } from "@/components/legal/policy-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Confidentialité et cookies" };

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage title="Confidentialité et cookies" updated="21 décembre 2026">
      <h2>Responsable du traitement</h2>
      <p>
        {SITE.name}, <ToComplete>forme juridique, adresse</ToComplete>. Contact : {SITE.email}.
      </p>
      <h2>Données collectées et pourquoi</h2>
      <ul>
        <li><strong>Compte</strong> : nom et adresse e-mail de votre compte Google, pour vous identifier et rattacher vos commandes.</li>
        <li><strong>Commandes</strong> : coordonnées, adresse de livraison, téléphone, articles et montants, pour livrer et suivre vos commandes et respecter nos obligations comptables.</li>
        <li><strong>Adresses enregistrées et messages</strong> : pour préremplir vos commandes et répondre à vos demandes.</li>
        <li><strong>Paiement</strong> : vos données de carte sont saisies chez Stripe ; nous ne les voyons jamais.</li>
        <li><strong>Fidélité</strong> : l’historique de vos points, pour tenir votre solde.</li>
        <li><strong>Favoris</strong> : les produits que vous aimez, enregistrés sur votre compte quand vous êtes connectée.</li>
        <li><strong>Avis</strong> : votre note et votre texte, publiés sur la fiche du produit avec votre prénom et l’initiale de votre nom.</li>
      </ul>
      <h2>Bases légales</h2>
      <p>
        L’exécution de votre commande et de votre compte (commandes, adresses, fidélité, avis), nos obligations légales
        (factures, comptabilité) et notre intérêt légitime à répondre à vos messages et à prévenir la fraude.
      </p>
      <h2>Prestataires</h2>
      <ul>
        <li>Google (connexion), Stripe (paiement), Hostinger (hébergement du site et de la base de données).</li>
        <li>IGN Géoplateforme (Base Adresse Nationale) : quand vous tapez votre adresse en France, le texte saisi lui est envoyé pour vous proposer des adresses existantes.</li>
      </ul>
      <p>Certains de ces prestataires peuvent traiter des données hors de l’Union européenne, avec les garanties prévues par le RGPD.</p>
      <h2>Durée de conservation</h2>
      <p>
        Les données de commande sont conservées 10 ans (obligation comptable). Les adresses enregistrées et les messages
        sont conservés tant que votre compte est actif, puis supprimés 3 ans après votre dernière activité. Les points de
        fidélité et les favoris suivent la même règle. Un avis reste publié jusqu’à ce que vous demandiez son retrait.
      </p>
      <h2>Vos droits</h2>
      <p>
        Vous pouvez accéder à vos données, les rectifier, les supprimer, vous opposer à leur traitement ou demander leur
        portabilité en écrivant à {SITE.email}. Vous pouvez aussi saisir la CNIL (cnil.fr).
      </p>
      <h2>Cookies</h2>
      <p>
        Le site n’utilise ni cookie publicitaire ni mesure d’audience. Il utilise seulement ce qui est nécessaire à son
        fonctionnement : le cookie de session de votre connexion, et le stockage de votre navigateur pour votre panier,
        vos favoris et vos produits récemment vus. Aucun consentement n’est donc demandé.
      </p>
    </PolicyPage>
  );
}
