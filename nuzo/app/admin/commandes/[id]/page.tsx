import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminSkeleton } from "@/components/admin/admin-ui";
import { OrderView } from "@/components/admin/order-view";
import { getAdminOrder } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";

async function AdminOrderContent({ params }: Pick<PageProps<"/admin/commandes/[id]">, "params">) {
  const { id } = await params;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const order = await getAdminOrder(db, id);
  if (!order) notFound();
  return <OrderView order={order} />;
}

export default function AdminOrderPage({ params }: PageProps<"/admin/commandes/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminOrderContent params={params} />
    </Suspense>
  );
}
