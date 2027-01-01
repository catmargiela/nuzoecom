import { LogOut, Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Outlet, ScrollRestoration, useLocation, useOutletContext } from "react-router";
import { SHOP_CHANGED } from "../lib/api";
import { useAction, useLoad, type Load } from "../lib/hooks";
import type { Overview } from "../lib/types";
import { ArchMark } from "./arch-mark";
import { Nav, NavSheet } from "./nav";
import { SearchEverywhere } from "./search-everywhere";
import { useSession } from "./session";
import { ErrorBanner } from "./ui";

/** The overview behind the menu's counters, shared with the home page. */
export const useOverview = (): Load<Overview> => useOutletContext<Load<Overview>>();

const initials = (name: string): string => name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word.charAt(0)).join("");

export function Layout() {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const leaving = useAction();
  const overview = useLoad<Overview>("/overview");
  const { reload } = overview;
  // Counters follow the work done: read again after every change made here, and on every change of page.
  useEffect(() => {
    window.addEventListener(SHOP_CHANGED, reload);
    return () => window.removeEventListener(SHOP_CHANGED, reload);
  }, [reload]);
  const { pathname } = useLocation();
  const seen = useRef(pathname);
  useEffect(() => {
    if (seen.current === pathname) return;
    seen.current = pathname;
    reload();
  }, [pathname, reload]);
  return (
    <div className="shell">
      <a className="skip-link" href="#main">Aller au contenu</a>
      <header className="topbar">
        <button type="button" className="icon-button menu-button" aria-label="Ouvrir le menu" aria-haspopup="dialog" onClick={() => setOpen(true)}><Menu size={22} /></button>
        <Link to="/" className="brand" aria-label="NUZO, accueil de l’administration"><ArchMark height={36} /><span className="brand-name">NUZO</span></Link>
        <SearchEverywhere />
        <Link to="/account" className="topbar-user" title={user.email} aria-label={`Mon compte, ${user.name}`}><span className="topbar-name">{user.name}</span><span className="avatar" aria-hidden>{initials(user.name)}</span></Link>
        <button type="button" className="icon-button" aria-label="Se déconnecter" title="Se déconnecter" disabled={leaving.pending} onClick={() => void leaving.run(signOut)}><LogOut size={18} /></button>
      </header>
      <aside className="sidebar"><Nav overview={overview.data} /></aside>
      {open && <NavSheet overview={overview.data} onClose={() => setOpen(false)} />}
      <main id="main" className="content"><ErrorBanner error={leaving.error} /><Outlet context={overview} /></main>
      <ScrollRestoration />
    </div>
  );
}
