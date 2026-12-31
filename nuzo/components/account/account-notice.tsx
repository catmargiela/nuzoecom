import type { ReactNode } from "react";

interface AccountNoticeProps {
  title: string;
  children?: ReactNode;
}

/** Calm message box for empty lists and unavailable services. */
export function AccountNotice({ title, children }: AccountNoticeProps) {
  return (
    <div className="rounded-[6px] border border-line bg-ivory px-6 py-10 text-center sm:px-10">
      <p className="font-display text-2xl italic">{title}</p>
      {children ? <div className="mt-3 text-ink-soft">{children}</div> : null}
    </div>
  );
}

/** Shown when DATABASE_URL is not configured or the database cannot be reached. */
export function DatabaseUnavailable() {
  return (
    <AccountNotice title="Cette rubrique est momentanément indisponible.">
      Réessayez dans quelques instants. Vos commandes et vos informations sont bien conservées.
    </AccountNotice>
  );
}
