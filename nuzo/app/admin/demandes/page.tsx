import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_LINK, AdminCard, AdminEmpty, AdminPage, AdminSkeleton, AdminTabs } from "@/components/admin/admin-ui";
import { ReplyForm } from "@/components/admin/reply-form";
import { closeSupportAction } from "@/lib/admin/actions";
import { listAllSupportRequests } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { SUPPORT_STATUSES, type SupportStatus } from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";

const STATUS_TEXT: Readonly<Record<SupportStatus, string>> = { open: "À traiter", answered: "Répondu", closed: "Clos" };

async function SupportRequests({ searchParams }: Pick<PageProps<"/admin/demandes">, "searchParams">) {
  const params = await searchParams;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const status = SUPPORT_STATUSES.find((s) => s === params.statut) ?? "open";
  const requests = await listAllSupportRequests(db, status);

  return (
    <AdminPage narrow title="Demandes clients">
      <AdminCard flush>
        <AdminTabs
          label="Filtrer par statut"
          tabs={SUPPORT_STATUSES.map((s) => ({ label: STATUS_TEXT[s], href: `${routes.adminSupport}?statut=${s}`, current: s === status }))}
        />
        {requests.length === 0 ? <AdminEmpty title="Aucune demande" /> : null}
        <ul className="divide-y divide-line">
          {requests.map((request) => (
            <li key={request.id} className="space-y-3 p-4">
              <div>
                <div className="flex flex-wrap justify-between gap-x-4">
                  <h2 className="font-semibold">{request.subject}</h2>
                  <span className="text-ink-soft">{formatDate(request.createdAt)}</span>
                </div>
                <p className="text-ink-soft">
                  <Link href={routes.adminCustomer(request.accountEmail)} className={ADMIN_LINK}>{request.accountEmail}</Link>
                  {request.orderNumber ? ` · commande #${request.orderNumber}` : ""}
                </p>
              </div>
              <p className="whitespace-pre-line">{request.message}</p>
              {request.reply ? (
                <div className="rounded-lg bg-[#f1f1f1] px-3 py-2">
                  <p className="text-xs font-semibold text-ink-soft">Votre réponse</p>
                  <p className="whitespace-pre-line">{request.reply}</p>
                </div>
              ) : (
                <ReplyForm requestId={request.id} />
              )}
              {request.status !== "closed" ? (
                <form action={closeSupportAction}>
                  <input type="hidden" name="id" value={request.id} />
                  <button type="submit" className={`cursor-pointer ${ADMIN_LINK}`}>Clore la demande</button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminSupportPage({ searchParams }: PageProps<"/admin/demandes">) {
  return (
    <Suspense fallback={<AdminSkeleton title="Demandes clients" />}>
      <SupportRequests searchParams={searchParams} />
    </Suspense>
  );
}
