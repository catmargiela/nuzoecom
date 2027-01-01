"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Below this, the visitor only glanced at another tab. */
const AWAY_MS = 3_000;

/**
 * Rendered for visitors and staff. Staff who sign in or out in another tab (the back office)
 * and come back to this one see it here too, without reloading the page.
 */
export function RecheckSession() {
  const router = useRouter();
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onChange = (): void => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS) router.refresh();
      hiddenAt = null;
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);
  return null;
}
