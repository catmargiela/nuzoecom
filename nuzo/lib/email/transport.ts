import "server-only";
import { createTransport } from "nodemailer";
import { SITE } from "../site";

export interface OutgoingEmail {
  readonly to: string;
  readonly subject: string;
  readonly body: string;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

/** Gmail app passwords are 16 letters, shown by Google in groups of four. */
const APP_PASSWORD_PATTERN = /^[a-z]{16}$/;

let mailer: Mailer | null = null;

/**
 * Sends through the shop's Gmail account (GMAIL_USER + GMAIL_APP_PASSWORD, an app
 * password from the Google account's security page). Null when not configured:
 * the e-mails then wait in the outbox, visible in the back office.
 */
export function getMailer(): Mailer | null {
  if (mailer) return mailer;
  const user = process.env.GMAIL_USER?.trim();
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "").toLowerCase();
  if (!user || !password || !APP_PASSWORD_PATTERN.test(password)) return null;
  const transport = createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: password } });
  mailer = {
    async send(email) {
      await transport.sendMail({ from: { name: SITE.name, address: user }, to: { name: "", address: email.to }, subject: email.subject, text: email.body });
    },
  };
  return mailer;
}
