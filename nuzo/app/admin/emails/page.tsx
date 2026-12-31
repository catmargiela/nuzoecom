import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_LINK, AdminBadge, AdminCard, AdminEmpty, AdminPage, AdminSkeleton, type BadgeTone } from "@/components/admin/admin-ui";
import { ResendEmailButton } from "@/components/admin/resend-email-button";
import { listEmails } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import type { EmailKind, EmailStatus } from "@/lib/db/schema";
import { getMailer } from "@/lib/email/transport";
import { formatDateTime } from "@/lib/format";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site";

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

const STATUS_TONES: Readonly<Record<EmailStatus, BadgeTone>> = {
  pending: "attention",
  sending: "info",
  sent: "success",
  failed: "critical",
};

async function Emails() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const rows = await listEmails(db);
  const configured = getMailer() !== null;

  return (
    <AdminPage title="E-mails" subtitle={`Tous les e-mails envoyés par le site, depuis ${SITE.email}.`}>
      {configured ? null : (
        <p role="note" className="rounded-xl bg-[#ffef9d] px-4 py-3 text-[#4f4700]">
          L’envoi n’est pas encore configuré : les e-mails attendent ici. Ajoutez GMAIL_USER et GMAIL_APP_PASSWORD, puis cliquez sur
          « Renvoyer ».
        </p>
      )}
      <AdminCard flush>
        {rows.length === 0 ? (
          <AdminEmpty title="Aucun e-mail pour le moment">Ils apparaîtront ici dès la première commande.</AdminEmpty>
        ) : (
          <ul className="divide-y divide-[#ebebeb]">
            {rows.map((email) => (
              <li key={email.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <AdminBadge tone={STATUS_TONES[email.status]}>{STATUS_TEXT[email.status]}</AdminBadge>
                  <span className="text-xs text-ink-soft">{KIND_TEXT[email.kind]} · {formatDateTime(email.sentAt ?? email.createdAt)}</span>
                  {email.lastError && email.status !== "sent" ? <span className="text-xs text-[#8e1f0b]">{email.lastError}</span> : null}
                </div>
                <details>
                  <summary className="cursor-pointer">
                    <span className="font-semibold">{email.subject}</span>
                    <span className="block text-ink-soft">À : {email.toAddress}</span>
                  </summary>
                  <pre className="mt-3 rounded-lg bg-[#f1f1f1] p-4 font-serif whitespace-pre-wrap">{email.body}</pre>
                </details>
                <div className="flex flex-wrap items-center gap-4 empty:hidden">
                  {email.orderId ? <Link href={routes.adminOrder(email.orderId)} className={ADMIN_LINK}>Voir la commande</Link> : null}
                  {email.status === "sent" ? null : <ResendEmailButton id={email.id} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminEmailsPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="E-mails" />}>
      <Emails />
    </Suspense>
  );
}
