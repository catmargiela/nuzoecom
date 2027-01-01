import type { Metadata } from "next";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountCard, AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { ContactForm } from "@/components/account/contact-form";
import { requireAccount } from "@/lib/account/session";
import { listSupportRequests, SUPPORT_SUBJECTS, type SupportRequest } from "@/lib/account/support";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { getShopSettings } from "@/lib/settings/live";

export const metadata: Metadata = { title: "Nous contacter", robots: { index: false } };

const STATUS_TEXT: Readonly<Record<SupportRequest["status"], string>> = {
  open: "En attente de réponse",
  answered: "Répondu",
  closed: "Clos",
};

interface RequestHistoryProps {
  requests: readonly SupportRequest[];
}

function RequestHistory({ requests }: RequestHistoryProps) {
  if (requests.length === 0) return null;
  return (
    <section aria-labelledby="history-title" className="mt-12">
      <h2 id="history-title" className="font-display text-3xl">Mes demandes</h2>
      <ul className="mt-5 space-y-4">
        {requests.map((request) => (
          <li key={request.id} className="rounded-[4px] border border-line bg-ivory p-5">
            <p className="flex flex-wrap justify-between gap-2 text-sm text-ink-soft">
              <span>
                {request.subject}
                {request.orderNumber ? ` · commande n° ${request.orderNumber}` : ""} · {formatDate(request.createdAt)}
              </span>
              <span>{STATUS_TEXT[request.status]}</span>
            </p>
            <p className="mt-2 whitespace-pre-line">{request.message}</p>
            {request.reply ? (
              <div className="mt-4 rounded-[3px] bg-blush px-4 py-3">
                <p className="text-sm text-mauve-deep">Réponse de NUZO</p>
                <p className="mt-1 whitespace-pre-line">{request.reply}</p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

async function ContactContent({ searchParams }: Pick<PageProps<"/compte/contact">, "searchParams">) {
  const params = await searchParams;
  const account = await requireAccount(routes.contact);
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const requests = await listSupportRequests(db, account.email);
  const fromOrder = Number(params.commande);
  return (
    <>
      <AccountCard>
        <ContactForm subjects={SUPPORT_SUBJECTS} orderNumber={Number.isInteger(fromOrder) && fromOrder > 0 ? fromOrder : undefined} />
      </AccountCard>
      <RequestHistory requests={requests} />
    </>
  );
}

export default async function ContactPage({ searchParams }: PageProps<"/compte/contact">) {
  const { contactEmail } = await getShopSettings();
  return (
    <>
      <AccountTitle lead={`Une question sur une commande, un produit, un retour ? Écrivez-nous ici ou à ${contactEmail}.`}>
        Nous contacter
      </AccountTitle>
      <Suspense fallback={<AccountSkeleton />}>
        <ContactContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
