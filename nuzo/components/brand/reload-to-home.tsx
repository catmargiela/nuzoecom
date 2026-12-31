"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { routes } from "@/lib/routes";

/** Reloading these must not lose an order, a sign-in or back-office work. */
const KEPT_PAGES: readonly string[] = [routes.checkout, routes.signIn, routes.signUp, routes.forgotPassword, routes.admin];

const isKept = (path: string): boolean => KEPT_PAGES.some((page) => path === page || path.startsWith(`${page}/`));

function isReload(): boolean {
  const [entry] = performance.getEntriesByType("navigation");
  return entry instanceof PerformanceNavigationTiming && entry.type === "reload";
}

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
 * After a reload, the opening intro lifts on the top of the home page, whatever the page
 * was. Links opened from outside (a shared product, an e-mail, the return from Stripe)
 * are not reloads: they keep their destination. Renders nothing.
 */
export function ReloadToHome() {
  const router = useRouter();
  useEffect(() => {
    const path = window.location.pathname;
    if (!isReload() || isKept(path)) return;
    if (path !== routes.home) router.replace(routes.home);
    return holdAtTop();
  }, [router]);
  return null;
}
