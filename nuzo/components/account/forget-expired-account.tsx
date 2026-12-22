"use client";

import { useEffect } from "react";
import { forgetLocalAccount, readOwner } from "@/lib/account/local-owner";
import { useHydrated } from "@/lib/hooks/use-hydrated";

/**
 * Rendered for visitors. If this browser still holds an account's cart (the session
 * expired without signing out), it is hidden from whoever uses the browser next.
 * The account keeps its copy and gets it back at the next sign-in.
 */
export function ForgetExpiredAccount() {
  const hydrated = useHydrated();
  useEffect(() => {
    if (hydrated && readOwner() !== null) forgetLocalAccount();
  }, [hydrated]);
  return null;
}
