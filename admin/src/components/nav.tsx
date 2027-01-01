import { ChartColumn, Home, Mail, Package, Percent, Settings, ShoppingBag, Store, Users, type LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import type { Overview } from "../lib/types";
import { CloseButton } from "./ui";

interface NavLinkItem {
  readonly to: string;
  readonly label: string;
  /** What is waiting in that section. */
  readonly waiting?: (overview: Overview) => number;
}

interface NavSection extends NavLinkItem {
  readonly icon: LucideIcon;
  readonly children?: readonly NavLinkItem[];
}

const RETURNS = "/orders?status=return_requested";

const SECTIONS: readonly NavSection[] = [
  { to: "/", label: "Accueil", icon: Home },
  {
    to: "/orders", label: "Commandes", icon: ShoppingBag, waiting: (o) => o.toPrepare + o.toShip,
    children: [
      { to: RETURNS, label: "Retours", waiting: (o) => o.returns },
      { to: "/failed-checkouts", label: "Paiements à vérifier", waiting: (o) => o.failedCheckouts },
    ],
  },
  {
    to: "/products", label: "Produits", icon: Package,
    children: [{ to: "/collections", label: "Collections" }, { to: "/inventory", label: "Stock", waiting: (o) => o.lowStock }, { to: "/reviews", label: "Avis" }],
  },
  { to: "/customers", label: "Clients", icon: Users, children: [{ to: "/messages", label: "Messages", waiting: (o) => o.openMessages }] },
  { to: "/discounts", label: "Réductions", icon: Percent },
  { to: "/analytics", label: "Statistiques", icon: ChartColumn },
  { to: "/emails", label: "E-mails", icon: Mail, waiting: (o) => o.failedEmails },
  { to: "/settings", label: "Réglages", icon: Settings, children: [{ to: "/staff", label: "Équipe" }] },
];

/** The back office lives on admin.<shop's domain>; from anywhere else (SSH tunnel), the shop's address is not known. */
const SHOP_URL = import.meta.env.DEV ? "http://localhost:3000" : /^admin\./.test(window.location.hostname) ? `https://${window.location.hostname.slice("admin.".length)}` : undefined;

function isCurrent(to: string, pathname: string, search: string): boolean {
  const onReturns = pathname === "/orders" && new URLSearchParams(search).get("status") === "return_requested";
  if (to === RETURNS) return onReturns;
  if (to === "/orders" && onReturns) return false;
  return pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));
}

function Count({ waiting }: { readonly waiting: number }) {
  return waiting > 0 ? <span className="nav-count">{waiting}<span className="visually-hidden"> en attente</span></span> : null;
}

interface NavProps {
  readonly overview: Overview | undefined;
  readonly onNavigate?: () => void;
}

export function Nav({ overview, onNavigate }: NavProps) {
  const { pathname, search } = useLocation();
  const link = (item: NavLinkItem, Icon?: LucideIcon) => (
    <Link to={item.to} onClick={onNavigate} aria-current={isCurrent(item.to, pathname, search) ? "page" : undefined} className={Icon ? "nav-link" : "nav-link nav-nested"}>
      {Icon && <Icon size={18} strokeWidth={1.7} aria-hidden />}{item.label}
      <Count waiting={overview && item.waiting ? item.waiting(overview) : 0} />
    </Link>
  );
  return (
    <nav className="nav" aria-label="Navigation">
      <ul className="plain-list">
        {SECTIONS.map((section) => (
          <li key={section.to}>
            {link(section, section.icon)}
            {section.children && <ul className="plain-list">{section.children.map((child) => <li key={child.to}>{link(child)}</li>)}</ul>}
          </li>
        ))}
      </ul>
      {SHOP_URL && <div>
        <p className="nav-title">Canal de vente</p>
        <a className="nav-link" href={SHOP_URL} target="_blank" rel="noreferrer"><Store size={18} strokeWidth={1.7} aria-hidden />Boutique en ligne<span className="visually-hidden"> (nouvel onglet)</span></a>
      </div>}
    </nav>
  );
}

/** The menu on small screens. Native dialog: focus stays inside and Escape closes. */
export function NavSheet({ overview, onClose }: { readonly overview: Overview | undefined; readonly onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const closed = () => { if (!ref.current?.open) onClose(); };
  return (
    <dialog ref={ref} className="nav-sheet" aria-label="Menu" onClose={closed} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="nav-sheet-body">
        <div className="row between nav-sheet-header"><span className="brand-name">NUZO</span><CloseButton label="Fermer le menu" onClick={onClose} /></div>
        <Nav overview={overview} onNavigate={onClose} />
      </div>
    </dialog>
  );
}
