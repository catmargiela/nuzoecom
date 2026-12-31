import { Boxes, ChartColumn, CreditCard, FolderOpen, Home, LogOut, Mail, Menu, MessageSquare, Package, ShoppingBag, Star, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, ScrollRestoration } from "react-router";
import { useAction } from "../lib/hooks";
import { useSession } from "./session";
import { ErrorBanner } from "./ui";

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly nested?: boolean;
}

const NAV: readonly NavItem[] = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/orders", label: "Commandes", icon: ShoppingBag },
  { to: "/failed-checkouts", label: "Paiements à vérifier", icon: CreditCard, nested: true },
  { to: "/products", label: "Produits", icon: Package },
  { to: "/collections", label: "Collections", icon: FolderOpen, nested: true },
  { to: "/inventory", label: "Stock", icon: Boxes, nested: true },
  { to: "/customers", label: "Clients", icon: Users },
  { to: "/messages", label: "Messages", icon: MessageSquare, nested: true },
  { to: "/reviews", label: "Avis", icon: Star, nested: true },
  { to: "/analytics", label: "Statistiques", icon: ChartColumn },
  { to: "/emails", label: "E-mails", icon: Mail },
];

export function Layout() {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const leaving = useAction();
  return (
    <div className="shell">
      <a className="skip-link" href="#main">Aller au contenu</a>
      <header className="topbar">
        <button type="button" className="icon-button menu-button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}><Menu size={20} /></button>
        <span className="brand">NUZO</span>
        <span className="topbar-user">{user.name}</span>
        <button type="button" className="icon-button" aria-label="Se déconnecter" title="Se déconnecter" disabled={leaving.pending} onClick={() => void leaving.run(signOut)}><LogOut size={18} /></button>
      </header>
      <nav className={open ? "sidebar sidebar-open" : "sidebar"} aria-label="Navigation">
        {NAV.map(({ to, label, icon: Icon, nested }) => (
          <NavLink key={to} to={to} end={to === "/"} className={nested ? "nav-nested" : undefined} onClick={() => setOpen(false)}>
            <Icon size={nested ? 14 : 18} aria-hidden /> {label}
          </NavLink>
        ))}
      </nav>
      <main id="main" className="content"><ErrorBanner error={leaving.error} /><Outlet /></main>
      <ScrollRestoration />
    </div>
  );
}
