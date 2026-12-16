"use client";

import { AccountNotice } from "@/components/account/account-notice";
import { buttonClasses } from "@/components/ui/button";

/** Shown when a section of the account fails to load (for example, the database is unreachable). */
interface AccountErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AccountError({ reset }: AccountErrorProps) {
  return (
    <AccountNotice title="Cette rubrique n’a pas pu se charger.">
      <p>Vos commandes et vos informations sont bien conservées. Réessayez dans quelques instants.</p>
      <button type="button" onClick={reset} className={buttonClasses("primary", "mt-5")}>
        Réessayer
      </button>
    </AccountNotice>
  );
}
