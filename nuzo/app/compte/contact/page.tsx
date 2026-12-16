import type { Metadata } from "next";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ContactForm } from "@/components/account/contact-form";
import { requireAccount } from "@/lib/account/session";
import { listSupportRequests, SUPPORT_SUBJECTS, type SupportRequest } from "@/lib/account/support";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site";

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
      <h3 id="history-title" className="font-display text-3xl">Mes demandes</h3>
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
      <ContactForm subjects={SUPPORT_SUBJECTS} orderNumber={Number.isInteger(fromOrder) && fromOrder > 0 ? fromOrder : undefined} />
      <RequestHistory requests={requests} />
    </>
  );
}

export default function ContactPage({ searchParams }: PageProps<"/compte/contact">) {
  return (
    <section aria-labelledby="contact-title">
      <h2 id="contact-title" className="font-display text-4xl italic">Nous contacter</h2>
      <p className="mt-2 text-ink-soft">
        Une question sur une commande, un produit, un retour ? Écrivez-nous ici ou à {SITE.email}.
      </p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <ContactContent searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
