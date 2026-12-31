import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_INPUT } from "@/components/admin/admin-form-pieces";
import { adminButton, AdminCard, AdminEmpty, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
import { CustomersTable } from "@/components/admin/customers-table";
import { listCustomers } from "@/lib/admin/customers";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { pluralize } from "@/lib/format";
import { routes } from "@/lib/routes";

async function Customers({ searchParams }: Pick<PageProps<"/admin/clients">, "searchParams">) {
  const params = await searchParams;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const search = typeof params.q === "string" ? params.q : "";
  const customers = await listCustomers(db, search);

  return (
    <AdminPage title="Clients" subtitle={pluralize(customers.length, "client")}>
      <AdminCard flush>
        <form className="flex gap-2 border-b border-line p-2">
          <input
            key={search}
            type="search"
            name="q"
            defaultValue={search}
            maxLength={100}
            aria-label="Rechercher un e-mail"
            placeholder="Rechercher un e-mail"
            className={ADMIN_INPUT}
          />
          <button type="submit" className={adminButton("secondary")}>Rechercher</button>
          {search ? <Link href={routes.adminCustomers} className={adminButton("secondary")}>Effacer</Link> : null}
        </form>
        {customers.length === 0 ? <AdminEmpty title="Aucun client trouvé" /> : <CustomersTable customers={customers} />}
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminCustomersPage({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <Suspense fallback={<AdminSkeleton title="Clients" />}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}
