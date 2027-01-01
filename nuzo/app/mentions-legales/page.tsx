import type { Metadata } from "next";
import { PolicyPage, ToComplete } from "@/components/legal/policy-page";
import { getShopSettings } from "@/lib/settings/live";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Mentions légales" };

export default async function LegalNoticePage() {
  const { contactEmail } = await getShopSettings();
  return (
    <PolicyPage title="Mentions légales" updated="21 décembre 2026">
      <h2>Éditeur du site</h2>
      <ul>
        <li>{SITE.name} : <ToComplete>raison sociale et forme juridique (micro-entreprise, SAS…)</ToComplete></li>
        <li>Siège : <ToComplete>adresse</ToComplete></li>
        <li>SIREN / SIRET : <ToComplete>numéro</ToComplete></li>
        <li>TVA intracommunautaire : <ToComplete>numéro, ou « TVA non applicable, art. 293 B du CGI »</ToComplete></li>
        <li>Directeur de la publication : <ToComplete>nom</ToComplete></li>
        <li>Contact : {contactEmail}</li>
      </ul>
      <h2>Hébergeur</h2>
      <p>
        Hostinger International Ltd., 61 Lordou Vironos Street, 6023 Larnaca, Chypre (site et base de données).
        Site : hostinger.com ; contact : hostinger.com/contacts.
      </p>
      <p>Paiements : Stripe (stripe.com).</p>
      <h2>Propriété intellectuelle</h2>
      <p>
        Le nom {SITE.name}, le logo, les textes et la mise en page du site sont protégés. Toute reproduction sans
        autorisation est interdite.
      </p>
    </PolicyPage>
  );
}
