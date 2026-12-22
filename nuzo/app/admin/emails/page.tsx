import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ResendEmailButton } from "@/components/admin/resend-email-button";
import { listEmails } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import type { EmailKind, EmailStatus } from "@/lib/db/schema";
import { getMailer } from "@/lib/email/transport";
import { formatDateTime } from "@/lib/format";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "E-mails · Back-office" };

const KIND_TEXT: Readonly<Record<EmailKind, string>> = {
  admin_new_order: "Alerte boutique",
  order_confirmation: "Confirmation cliente",
  order_status: "Suivi cliente",
};

const STATUS_TEXT: Readonly<Record<EmailStatus, string>> = {
  pending: "En attente",
  sending: "En cours d’envoi",
  sent: "Envoyé",
  failed: "Échec",
};

async function EmailsList() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const rows = await listEmails(db);
  const configured = getMailer() !== null;

  return (
    <div className="space-y-6">
      {configured ? null : (
        <p role="note" className="rounded-[4px] border border-mauve bg-shell px-4 py-3">
          L’envoi n’est pas encore configuré : les e-mails attendent ici. Ajoutez GMAIL_USER et GMAIL_APP_PASSWORD, puis cliquez sur
          « Renvoyer ».
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-ink-soft">Aucun e-mail pour le moment. Ils apparaîtront ici dès la première commande.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {rows.map((email) => (
            <li key={email.id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="rounded-full bg-shell px-3 text-sm">{KIND_TEXT[email.kind]}</span>
                <span className={email.status === "failed" ? "font-semibold text-mauve-deep" : "text-ink-soft"}>
                  {STATUS_TEXT[email.status]}
                  {email.lastError && email.status !== "sent" ? ` (${email.lastError})` : ""}
                </span>
                <span className="text-sm text-ink-soft">{formatDateTime(email.sentAt ?? email.createdAt)}</span>
              </div>
              <details>
                <summary className="cursor-pointer">
                  <span className="text-lg">{email.subject}</span>
                  <span className="block text-ink-soft">À : {email.toAddress}</span>
                </summary>
                <pre className="mt-3 whitespace-pre-wrap rounded-[4px] bg-shell/60 p-4 font-sans text-[0.95rem]">{email.body}</pre>
              </details>
              <div className="flex flex-wrap items-center gap-4">
                {email.orderId ? (
                  <Link href={routes.adminOrder(email.orderId)} className="text-sm text-mauve-deep underline-offset-4 hover:underline">
                    Voir la commande
                  </Link>
                ) : null}
                {email.status === "sent" ? null : <ResendEmailButton id={email.id} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminEmailsPage() {
  return (
    <section aria-labelledby="admin-emails" className="space-y-6">
      <div>
        <h2 id="admin-emails" className="font-display text-3xl">E-mails</h2>
        <p className="mt-1 text-ink-soft">Tous les e-mails envoyés par le site, depuis nuzo.contact@gmail.com.</p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
        <EmailsList />
      </Suspense>
    </section>
  );
}
