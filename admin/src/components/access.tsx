import type { ReactNode } from "react";
import { Link, Outlet } from "react-router";
import { can, type Area } from "../lib/permissions";
import { useSession } from "./session";
import { EmptyState, Page } from "./ui";

export function useCan(): (area: Area) => boolean {
  const { user } = useSession();
  return (area) => can(user, area);
}

/** The pages of one part of the back office. The API refuses the rest by itself. */
export function Only({ area }: { readonly area: Area }) {
  return useCan()(area) ? <Outlet /> : <Page title="Accès réservé"><EmptyState title="Votre compte n’a pas accès à cette partie">Demandez à un propriétaire de la boutique. <Link to="/">Retour à l’accueil</Link></EmptyState></Page>;
}

/** A link to another part, or its text alone for someone who cannot open it. */
export function AreaLink({ area, to, className, children }: { readonly area: Area; readonly to: string; readonly className?: string; readonly children: ReactNode }) {
  return useCan()(area) ? <Link to={to} className={className}>{children}</Link> : <span className={className}>{children}</span>;
}
