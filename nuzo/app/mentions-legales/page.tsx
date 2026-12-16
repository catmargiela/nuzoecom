import type { Metadata } from "next";
import { PolicyPage, ToComplete } from "@/components/legal/policy-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Mentions légales" };

export default function LegalNoticePage() {
  return (
    <PolicyPage title="Mentions légales" updated="16 décembre 2026">
      <h2>Éditeur du site</h2>
      <ul>
        <li>{SITE.name} : <ToComplete>raison sociale et forme juridique (micro-entreprise, SAS…)</ToComplete></li>
        <li>Siège : <ToComplete>adresse</ToComplete></li>
        <li>SIREN / SIRET : <ToComplete>numéro</ToComplete></li>
        <li>TVA intracommunautaire : <ToComplete>numéro, ou « TVA non applicable, art. 293 B du CGI »</ToComplete></li>
        <li>Directeur de la publication : <ToComplete>nom</ToComplete></li>
        <li>Contact : {SITE.email}</li>
      </ul>
      <h2>Hébergeur</h2>
      <p>Vercel Inc., États-Unis (vercel.com).</p>
      <h2>Propriété intellectuelle</h2>
      <p>
        Le nom {SITE.name}, le logo, les textes et la mise en page du site sont protégés. Toute reproduction sans
        autorisation est interdite.
      </p>
    </PolicyPage>
  );
}
