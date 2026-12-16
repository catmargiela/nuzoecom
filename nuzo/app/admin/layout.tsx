import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Back-office", robots: { index: false, follow: false } };

const LINKS = [
  { label: "Commandes", href: routes.admin },
  { label: "Clients", href: routes.adminCustomers },
  { label: "Paiements à vérifier", href: routes.adminFailedCheckouts },
  { label: "Demandes clients", href: routes.adminSupport },
] as const;

interface AdminGateProps {
  children: ReactNode;
}

/** Nothing of the back office, not even its menu, reaches someone who is not an admin. */
async function AdminGate({ children }: AdminGateProps) {
  await requireAdmin();
  return (
    <>
      <p className="eyebrow">Back-office</p>
      <nav aria-label="Back-office" className="mt-4 flex flex-wrap gap-2 border-b border-line pb-5">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="rounded-full border border-line px-4 py-1.5 hover:border-mauve hover:text-mauve-deep">
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="mt-8">{children}</div>
    </>
  );
}

/** Back office: the layout hides everything from non-admins; every page and action checks again. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-10 lg:px-10">
      <Suspense fallback={<div className="h-96" />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}
