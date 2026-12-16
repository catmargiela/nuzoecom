import { ArchMark } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { routes } from "@/lib/routes";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
      <ArchMark className="h-20 w-auto text-ink" />
      <p className="eyebrow mt-8">Page introuvable</p>
      <h1 className="mt-4 font-display text-5xl italic">Cette page s’est égarée.</h1>
      <p className="mt-4 text-lg text-ink-soft">
        Chaque chose a sa belle place… mais pas celle-ci. Revenons à l’essentiel.
      </p>
      <ButtonLink href={routes.home} className="mt-9">
        Retour à l’accueil
      </ButtonLink>
    </div>
  );
}
