const KEY = "nuzo:google-return";
/** Time left to choose an account on Google's page. */
const VALID_MS = 15 * 60_000;

/** Notes that the visitor is leaving for Google, so that their return is not taken for a new visit. */
export function markGoogleDeparture(): void {
  try {
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Storage blocked: the return lands on the home page, still signed in.
  }
}

/** True once, on the first page seen after a recent departure to Google. */
export function takeGoogleReturn(): boolean {
  try {
    const leftAt = Number(window.sessionStorage.getItem(KEY) ?? 0);
    window.sessionStorage.removeItem(KEY);
    return Date.now() - leftAt < VALID_MS;
  } catch {
    return false;
  }
}
