import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { api, ApiError } from "./api";
import type { PasskeyStep, StaffUser } from "./types";

const HANDOFF = /^#connexion=([\w-]+)$/;

/** The sign-in started on the storefront, if any. Read once, and removed from the address and the history. */
function takeHandoff(): string | undefined {
  const token = HANDOFF.exec(window.location.hash)?.[1];
  if (token) window.history.replaceState(null, "", window.location.pathname);
  return token;
}
const handoff = takeHandoff();
let resumed: Promise<PasskeyStep> | undefined;

export const hasHandoff = handoff !== undefined;

/** Works once: later calls get the first answer. */
export function resumeSignIn(): Promise<PasskeyStep> {
  resumed ??= api<PasskeyStep>("/session/resume", { method: "POST", body: { token: handoff } });
  return resumed;
}

const askDevice = (step: PasskeyStep): Promise<unknown> =>
  step.passkey === "create" ? startRegistration({ optionsJSON: step.options }) : startAuthentication({ optionsJSON: step.options });

/** Asks the device for the passkey, then opens the session. */
export async function answerPasskey(step: PasskeyStep): Promise<StaffUser> {
  if (!browserSupportsWebAuthn()) throw new ApiError(0, "passkey_unsupported", "Ce navigateur ne gère pas les passkeys. Essayez avec un autre.");
  const answer = await askDevice(step).catch((cause: unknown) => {
    // Browsers do not say whether the person cancelled or the device had no passkey.
    console.warn("passkey not given", cause);
    throw new ApiError(0, "passkey_cancelled", "Votre appareil n’a pas confirmé la passkey. Réessayez.");
  });
  return api<StaffUser>("/session/passkey", { method: "POST", body: answer });
}
