import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ReplyForm } from "@/components/admin/reply-form";
import { closeSupportAction } from "@/lib/admin/actions";
import { listAllSupportRequests } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { SUPPORT_STATUSES, type SupportStatus } from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";

const STATUS_TEXT: Readonly<Record<SupportStatus, string>> = { open: "À traiter", answered: "Répondu", closed: "Clos" };

async function RequestsList({ searchParams }: Pick<PageProps<"/admin/demandes">, "searchParams">) {
  const params = await searchParams;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const status = SUPPORT_STATUSES.find((s) => s === params.statut) ?? "open";
  const requests = await listAllSupportRequests(db, status);

  return (
    <div className="space-y-6">
      <ul className="flex gap-2">
        {SUPPORT_STATUSES.map((s) => (
          <li key={s}>
            <a
              href={`${routes.adminSupport}?statut=${s}`}
              aria-current={s === status ? "true" : undefined}
              className="block rounded-full border border-line px-4 py-1.5 aria-[current=true]:bg-mauve aria-[current=true]:text-ivory"
            >
              {STATUS_TEXT[s]}
            </a>
          </li>
        ))}
      </ul>
      {requests.length === 0 ? <p className="text-ink-soft">Aucune demande.</p> : null}
      <ul className="space-y-5">
        {requests.map((request) => (
          <li key={request.id} className="rounded-[4px] border border-line bg-ivory p-5">
            <p className="text-sm text-ink-soft">
              {request.accountEmail} · {request.subject}
              {request.orderNumber ? ` · commande n° ${request.orderNumber}` : ""} · {formatDate(request.createdAt)}
            </p>
            <p className="mt-2 whitespace-pre-line">{request.message}</p>
            {request.reply ? (
              <p className="mt-3 whitespace-pre-line rounded-[3px] bg-blush px-4 py-3">{request.reply}</p>
            ) : (
              <div className="mt-4"><ReplyForm requestId={request.id} /></div>
            )}
            {request.status !== "closed" ? (
              <form action={closeSupportAction} className="mt-3">
                <input type="hidden" name="id" value={request.id} />
                <button type="submit" className="text-sm text-mauve-deep underline-offset-4 hover:underline">Clore la demande</button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminSupportPage({ searchParams }: PageProps<"/admin/demandes">) {
  return (
    <section aria-labelledby="support">
      <h1 id="support" className="font-display text-4xl italic">Demandes clients</h1>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <RequestsList searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
