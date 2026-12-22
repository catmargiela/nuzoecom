/** Last notification the admin was alerted about in this tab session, so a toast shows once. */
const KEY = "nuzo:admin-alert:last";

export function lastAlerted(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberAlerted(id: string): void {
  try {
    window.sessionStorage.setItem(KEY, id);
  } catch {
    // Storage blocked: the toast may show again on the next page, nothing worse.
  }
}

/** Shows a system notification when the admin allowed them; does nothing otherwise. */
export function systemNotify(title: string, body: string, href: string): void {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const notification = new Notification(title, { body, tag: "nuzo-admin", icon: "/icon.svg" });
  notification.onclick = () => {
    window.focus();
    window.location.assign(href);
  };
}

/** Sent once the admin has opened the notifications, so the alert checks again at once. */
export const NOTIFICATIONS_SEEN_EVENT = "nuzo:admin-notifications-seen";
