import "server-only";
import { and, eq, gt, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import type { Database } from "../db/client";
import { emails } from "../db/schema";
import { readSettings } from "../settings/read";
import type { EmailDraft } from "./templates";
import { getMailer, type Mailer } from "./transport";

type EmailRow = typeof emails.$inferSelect;

export type SendOutcome = "sent" | "failed" | "not_configured" | "not_found";

const MAX_ATTEMPTS = 3;
const BATCH = 10;
/** Older pending e-mails are left for a manual resend from the back office. */
const AUTO_SEND_WINDOW = sql`now() - interval '2 days'`;
/** A sender that died mid-way leaves "sending" rows: they are taken again after this. */
const STUCK_AFTER = sql`now() - interval '10 minutes'`;

function emailRow(draft: EmailDraft): typeof emails.$inferInsert {
  return { ...draft, status: "pending" };
}

/** Short, data-free code of a sending error (e.g. "EAUTH", "ETIMEDOUT"). */
function errorCode(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (typeof code === "string" && code.length <= 40) return code;
  return error instanceof Error ? error.name.slice(0, 40) : "unknown";
}

const stuck = and(eq(emails.status, "sending"), lt(emails.claimedAt, STUCK_AFTER));
/** Automatic sending gives up on a row interrupted MAX_ATTEMPTS times; a manual resend still can. */
const stuckRetryable = and(stuck, lt(emails.attempts, MAX_ATTEMPTS));

/** Takes rows for sending in one statement; concurrent senders never get the same row. */
async function claim(db: Database, where: SQL | undefined, limit: number): Promise<EmailRow[]> {
  const ids = db.select({ id: emails.id }).from(emails).where(where).limit(limit).for("update", { skipLocked: true });
  return db
    .update(emails)
    .set({ status: "sending", claimedAt: sql`now()`, attempts: sql`${emails.attempts} + 1` })
    .where(inArray(emails.id, ids))
    .returning();
}

async function deliver(db: Database, mailer: Mailer, row: EmailRow): Promise<"sent" | "failed"> {
  try {
    const { contactEmail } = await readSettings(db);
    await mailer.send({ id: row.id, to: row.toAddress, replyTo: contactEmail, subject: row.subject, body: row.body });
  } catch (error: unknown) {
    const code = errorCode(error);
    console.error(`[email] ${row.kind} ${row.id} not sent: ${code}`);
    const status = row.attempts >= MAX_ATTEMPTS ? "failed" : "pending";
    await db.update(emails).set({ status, lastError: code }).where(eq(emails.id, row.id));
    return "failed";
  }
  // Sent: if recording that fails, the row stays "sending" (never "pending"), so it is not sent twice right away.
  await db
    .update(emails)
    .set({ status: "sent", sentAt: sql`now()`, lastError: null })
    .where(eq(emails.id, row.id))
    .catch((cause: unknown) => console.error(`[email] ${row.id} sent but not marked: ${errorCode(cause)}`));
  return "sent";
}

/** Sends recent e-mails still waiting. Best effort: failures stay listed in the back office. */
export async function deliverPendingEmails(db: Database): Promise<void> {
  const mailer = getMailer();
  if (!mailer) {
    console.warn("[email] Not configured: set RESEND_API_KEY and EMAIL_FROM. E-mails wait in the outbox.");
    return;
  }
  // One at a time: an e-mail held while another is slow could be taken over and sent twice.
  // A failure ends the run, or the same e-mail would use up its attempts at once.
  for (let sent = 0; sent < BATCH; sent += 1) {
    const [row] = await claim(db, and(gt(emails.createdAt, AUTO_SEND_WINDOW), or(eq(emails.status, "pending"), stuckRetryable)), 1);
    if (!row || (await deliver(db, mailer, row)) === "failed") return;
  }
}

/** Back-office "send again": any e-mail not already sent, whatever its age. */
export async function resendEmail(db: Database, id: string): Promise<SendOutcome> {
  const mailer = getMailer();
  if (!mailer) return "not_configured";
  const waiting = or(inArray(emails.status, ["pending", "failed"]), stuck);
  const [row] = await claim(db, and(eq(emails.id, id), waiting), 1);
  if (!row) return "not_found";
  return deliver(db, mailer, row);
}

/**
 * Stores e-mails to send. The alert and the confirmation of an order exist once
 * (unique index), so queueing them again after a webhook retry changes nothing.
 */
export async function queueEmails(db: Database, drafts: readonly EmailDraft[]): Promise<void> {
  if (drafts.length === 0) return;
  await db.insert(emails).values(drafts.map(emailRow)).onConflictDoNothing();
}
