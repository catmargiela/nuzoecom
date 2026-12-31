"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { takeGoogleReturn } from "@/lib/auth/google-return";
import { routes } from "@/lib/routes";

/** Never left: it would lose an order, a sign-in, an e-mail confirmation or back-office work. */
const KEPT_PAGES: readonly string[] = [routes.checkout, routes.signIn, routes.signUp, routes.forgotPassword, routes.admin];

/** Also kept when a link opens them: order e-mails, legal pages linked from Stripe. */
const KEPT_ON_ARRIVAL: readonly string[] = [
  routes.account,
  routes.terms,
  routes.legalNotice,
  routes.privacyPolicy,
  routes.returnsPolicy,
  routes.shippingPolicy,
];

const isIn = (pages: readonly string[], path: string): boolean =>
  pages.some((page) => path === page || path.startsWith(`${page}/`));

/** True when this page load is someone opening the site, or reloading it. */
function opensTheSite(path: string): boolean {
  const [entry] = performance.getEntriesByType("navigation");
  if (!(entry instanceof PerformanceNavigationTiming) || isIn(KEPT_PAGES, path)) return false;
  if (entry.type === "reload") return true;
  // Back from Google: they asked for this page when they signed in.
  if (takeGoogleReturn()) return false;
  // A page of the site opened in a new tab from the site itself is not an arrival.
  const fromInside = document.referrer !== "" && new URL(document.referrer).origin === window.location.origin;
  return entry.type === "navigate" && !fromInside && !isIn(KEPT_ON_ARRIVAL, path);
}

/** Decided once per page load: React may run the effect again, and the return from Google is only noted once. */
let opening: boolean | null = null;

/** Still under the veil of the intro, which starts to lift at 1.9 s (globals.css). */
const HOLD_MS = 1_600;
const USER_SCROLL = ["wheel", "touchstart", "keydown"] as const;

/**
 * Keeps the page at its top while the intro covers it: the browser and the router both
 * restore or adjust the scroll position at their own pace. Stops as soon as the visitor scrolls.
 */
function holdAtTop(): () => void {
  const toTop = (): void => window.scrollTo({ top: 0, behavior: "instant" });
  const stop = (): void => {
    window.clearInterval(repeat);
    window.clearTimeout(end);
    USER_SCROLL.forEach((name) => window.removeEventListener(name, stop));
    window.history.scrollRestoration = "auto";
  };
  window.history.scrollRestoration = "manual";
  toTop();
  const repeat = window.setInterval(toTop, 100);
  const end = window.setTimeout(stop, HOLD_MS);
  USER_SCROLL.forEach((name) => window.addEventListener(name, stop, { passive: true }));
  return stop;
}

/**
 * Opening or reloading the site always lifts the intro on the top of the home page, even
 * from a link to a product (the shop's choice). Renders nothing.
 */
export function OpenOnHome() {
  const router = useRouter();
  useEffect(() => {
    const path = window.location.pathname;
    opening ??= opensTheSite(path);
    if (!opening) return;
    if (path !== routes.home) router.replace(routes.home);
    return holdAtTop();
  }, [router]);
  return null;
}
