"use client";

import { ArchMark } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";

/** What the customer sees when a page breaks, in the shop's own look. */
export function PageError() {
  // Real page loads: a tab opened before a deployment gets the new version.
  return (
    <div role="alert" className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
      <ArchMark className="h-20 w-auto text-ink" />
      <h1 className="mt-8 font-display text-4xl italic">Cette page n’a pas pu s’afficher.</h1>
      <p className="mt-4 text-lg text-ink-soft">
        La boutique vient peut-être d’être mise à jour, ou la connexion a été coupée. Votre panier est conservé.
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className={buttonClasses("primary")}>
          Recharger la page
        </button>
        <button type="button" onClick={() => window.location.replace("/")} className={buttonClasses("outline")}>
          Retour à l’accueil
        </button>
      </div>
    </div>
  );
}
