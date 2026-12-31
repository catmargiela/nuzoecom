import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminSkeleton } from "@/components/admin/admin-ui";
import { DashboardView } from "@/components/admin/dashboard-view";
import { getAdminDashboard } from "@/lib/admin/dashboard";
import { listAllOrders } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { orderFilterFrom } from "@/lib/orders/status";

async function Dashboard() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const [stats, toPrepare] = await Promise.all([
    getAdminDashboard(db),
    listAllOrders(db, orderFilterFrom("en-cours"), ""),
  ]);
  return <DashboardView stats={stats} toPrepare={toPrepare} />;
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="Accueil" />}>
      <Dashboard />
    </Suspense>
  );
}
