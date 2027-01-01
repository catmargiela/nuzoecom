import "server-only";
import { createHash } from "node:crypto";
import { SITE } from "../site";

export interface OutgoingEmail {
  /** When set, a retry of the same e-mail is not sent twice. */
  readonly id?: string;
  readonly to: string;
  /** The shop's mailbox, from its settings. */
  readonly replyTo: string;
  readonly subject: string;
  readonly body: string;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

const RESEND_URL = "https://api.resend.com/emails";
/** Well under the 10 minutes after which another sender takes the e-mail over (outbox.ts). */
const TIMEOUT_MS = 30_000;
const ERROR_NAME = /^[a-z_]{1,40}$/;

/** `code` is safe to log and store; Resend's own message may quote the address. */
class SendError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SendError";
  }
}

async function refusalCode(response: Response): Promise<string> {
  const answer: unknown = await response.json().catch(() => null);
  const name = typeof answer === "object" && answer !== null && "name" in answer ? answer.name : undefined;
  return typeof name === "string" && ERROR_NAME.test(name) ? `${response.status}_${name}`.slice(0, 40) : `http_${response.status}`;
}

async function sendWithResend(key: string, from: string, email: OutgoingEmail): Promise<void> {
  const sender = `${SITE.name} <${from}>`;
  const body = JSON.stringify({ from: sender, to: email.to, reply_to: email.replyTo, subject: email.subject, text: email.body });
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "nuzo-storefront/1.0" };
  // The Go backend sends from the same outbox: internal/mail/resend.go must build the same request and key.
  if (email.id) headers["Idempotency-Key"] = createHash("sha256").update([email.id, sender, email.to, email.replyTo, email.subject, email.body].join("\0")).digest("hex");
  const response = await fetch(RESEND_URL, { method: "POST", headers, body, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) }).catch((cause: unknown) => {
    throw new SendError(cause instanceof DOMException && cause.name === "TimeoutError" ? "timeout" : "connect");
  });
  if (!response.ok) throw new SendError(await refusalCode(response));
}

/**
 * Sends through resend.com (RESEND_API_KEY), from an address of a domain verified there
 * (EMAIL_FROM). Null when not configured: the e-mails then wait in the outbox, visible in
 * the back office.
 */
export function getMailer(): Mailer | null {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) return null;
  return { send: (email) => sendWithResend(key, from, email) };
}
