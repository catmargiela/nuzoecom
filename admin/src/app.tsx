import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserRouter, Link, RouterProvider, useRouteError } from "react-router";
import { Only } from "./components/access";
import { Layout } from "./components/layout";
import { SessionContext, type Session } from "./components/session";
import { Button, EmptyState, ErrorBanner, Loading, Page } from "./components/ui";
import { api, SIGNED_IN_AGAIN, toApiError, whenSignedOut, type ApiError } from "./lib/api";
import type { StaffUser } from "./lib/types";
import { AccountPage } from "./pages/account";
import { AnalyticsPage } from "./pages/analytics";
import { CollectionPage } from "./pages/collection";
import { CollectionsPage } from "./pages/collections";
import { CustomerPage } from "./pages/customer";
import { CustomersPage } from "./pages/customers";
import { DiscountPage } from "./pages/discount";
import { DiscountsPage } from "./pages/discounts";
import { EmailsPage } from "./pages/emails";
import { FailedCheckoutsPage } from "./pages/failed-checkouts";
import { HomePage } from "./pages/home";
import { InventoryPage } from "./pages/inventory";
import { LoginPage, SignInAgain } from "./pages/login";
import { MessagePage } from "./pages/message";
import { MessagesPage } from "./pages/messages";
import { OrderPage } from "./pages/order";
import { OrdersPage } from "./pages/orders";
import { PackingSlipsPage } from "./pages/packing-slips";
import { ProductPage } from "./pages/product";
import { ProductsPage } from "./pages/products";
import { ReviewsPage } from "./pages/reviews";
import { SettingsPage } from "./pages/settings";
import { StaffPage } from "./pages/staff";

function NotFound() {
  return <Page title="Page introuvable"><EmptyState title="Cette page n’existe pas"><Link to="/">Retour à l’accueil</Link></EmptyState></Page>;
}

function Crash() {
  const error = useRouteError();
  console.error(error);
  return <Page title="Une erreur est survenue"><EmptyState title="Cette page n’a pas pu s’afficher"><Button onClick={() => window.location.reload()}>Recharger</Button></EmptyState></Page>;
}

const router = createBrowserRouter([
  // Printed: without the menu around it.
  { path: "orders/print", element: <PackingSlipsPage />, errorElement: <Crash /> },
  {
    element: <Layout />,
    errorElement: <Crash />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "account", element: <AccountPage /> },
      {
        element: <Only area="orders" />,
        children: [
          { path: "orders", element: <OrdersPage /> },
          { path: "orders/:id", element: <OrderPage /> },
          { path: "failed-checkouts", element: <FailedCheckoutsPage /> },
          { path: "emails", element: <EmailsPage /> },
        ],
      },
      {
        element: <Only area="products" />,
        children: [
          { path: "products", element: <ProductsPage /> },
          { path: "products/:id", element: <ProductPage /> },
          { path: "collections", element: <CollectionsPage /> },
          { path: "collections/:id", element: <CollectionPage /> },
          { path: "inventory", element: <InventoryPage /> },
          { path: "reviews", element: <ReviewsPage /> },
        ],
      },
      {
        element: <Only area="customers" />,
        children: [
          { path: "customers", element: <CustomersPage /> },
          { path: "customers/detail", element: <CustomerPage /> },
          { path: "messages", element: <MessagesPage /> },
          { path: "messages/:id", element: <MessagePage /> },
        ],
      },
      {
        element: <Only area="discounts" />,
        children: [
          { path: "discounts", element: <DiscountsPage /> },
          { path: "discounts/:id", element: <DiscountPage /> },
        ],
      },
      {
        element: <Only area="analytics" />,
        children: [
          { path: "analytics", element: <AnalyticsPage /> },
        ],
      },
      {
        element: <Only area="settings" />,
        children: [
          { path: "settings", element: <SettingsPage /> },
        ],
      },
      {
        element: <Only area="owner" />,
        children: [
          { path: "staff", element: <StaffPage /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

const TOAST_MS = 4000;

export function App() {
  // undefined: not known yet; null: signed out.
  const [user, setUser] = useState<StaffUser | null>();
  // The session ended while working: the page stays as it is, behind the sign-in.
  const [locked, setLocked] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<ApiError>();
  const [toast, setToast] = useState<{ readonly id: number; readonly message: string }>();

  const load = useCallback(() => {
    api<StaffUser>("/session").then(
      (account) => { setError(undefined); setUser(account); },
      (cause: unknown) => {
        const failure = toApiError(cause);
        if (failure.status !== 401) setError(failure);
      },
    );
  }, []);
  useEffect(() => {
    whenSignedOut(() => { setUser((current) => current ?? null); setLocked(true); });
    load();
  }, [load]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((message: string) => setToast((last) => ({ id: (last?.id ?? 0) + 1, message })), []);
  const signOut = useCallback(async () => {
    await api("/session", { method: "DELETE" });
    setSignedOut(true);
    setUser(null);
  }, []);
  const signedIn = (account: StaffUser) => {
    setUser(account);
    setLocked(false);
    window.dispatchEvent(new Event(SIGNED_IN_AGAIN));
  };
  const session = useMemo<Session | null>(() => (user ? { user, signOut, notify } : null), [user, signOut, notify]);

  if (error && !user) return <div className="login"><ErrorBanner error={error} retry={load} /></div>;
  if (user === undefined) return <Loading />;
  if (!session) return <LoginPage onSignedIn={signedIn} first={!signedOut} />;
  return (
    <SessionContext value={session}>
      {/* As transitions, address changes reach the search box late and move its cursor. */}
      <RouterProvider router={router} useTransitions={false} />
      {locked && <SignInAgain onSignedIn={signedIn} />}
      <div aria-live="polite">{toast && <div key={toast.id} className="toast">{toast.message}</div>}</div>
    </SessionContext>
  );
}
