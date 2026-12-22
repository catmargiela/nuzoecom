"use client";

import { useEffect, useState } from "react";
import { lastAlerted, NOTIFICATIONS_SEEN_EVENT, rememberAlerted, systemNotify } from "./alert-memory";
import { getAdminAlertAction, type AdminAlert } from "./notification-actions";

export type AlertItem = NonNullable<AdminAlert["latest"]>;

export interface AdminAlertState {
  readonly alert: AdminAlert;
  /** The newest notification if the admin has not been alerted about it yet in this tab session. */
  readonly fresh: AlertItem | null;
}

/** Marks the newest notification as alerted, and shows the system notification once. */
function freshOf(alert: AdminAlert): AlertItem | null {
  const latest = alert.latest;
  if (!latest || latest.id === lastAlerted()) return null;
  rememberAlerted(latest.id);
  systemNotify(latest.title, latest.message, latest.href);
  return latest;
}

/** Checked every 30 s on screen, every 2 min in a background tab (browsers slow timers anyway). */
const VISIBLE_MS = 30_000;
const HIDDEN_MS = 120_000;

/**
 * Polls the back-office notifications from any page of the site, for the admin only
 * (the action answers null to everyone else). Null until the first answer.
 */
export function useAdminAlert(): AdminAlertState | null {
  const [state, setState] = useState<AdminAlertState | null>(null);

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    let inFlight = false;
    /** Asked again while a check was running: its answer may predate the change. */
    let again = false;
    const poll = (): void => {
      inFlight = true;
      getAdminAlertAction()
        .then((next) => {
          if (stopped || !next) return;
          const fresh = freshOf(next);
          // A toast already showing stays until a newer notification replaces it.
          setState((previous) => ({ alert: next, fresh: fresh ?? previous?.fresh ?? null }));
        })
        .catch((cause: unknown) => console.warn("[admin-alert] poll failed", cause instanceof Error ? cause.name : cause))
        .finally(() => {
          inFlight = false;
          if (stopped) return;
          if (again) {
            again = false;
            poll();
            return;
          }
          timer = window.setTimeout(poll, document.visibilityState === "visible" ? VISIBLE_MS : HIDDEN_MS);
        });
    };
    // Coming back to the tab checks at once instead of waiting for the timer.
    const onVisible = (): void => {
      if (document.visibilityState !== "visible" || inFlight) return;
      window.clearTimeout(timer);
      poll();
    };
    const onSeen = (): void => {
      if (inFlight) {
        again = true;
        return;
      }
      window.clearTimeout(timer);
      poll();
    };
    poll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(NOTIFICATIONS_SEEN_EVENT, onSeen);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(NOTIFICATIONS_SEEN_EVENT, onSeen);
    };
  }, []);

  return state;
}
