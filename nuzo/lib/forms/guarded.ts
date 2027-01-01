import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

const UPDATED = "La boutique vient d’être mise à jour. Rechargez la page, puis réessayez.";
const UNREACHABLE = "La boutique n’a pas répondu. Vérifiez votre connexion, puis réessayez.";

/**
 * A form's server action that answers with a message when the request itself fails: no
 * network, a server restarting, or a page opened before a deployment. Left alone, the
 * error would take the whole page down. Redirects go through.
 */
export function guarded<State extends { readonly error: string | null }>(action: (state: State, data: FormData) => Promise<State>) {
  return async (state: State, data: FormData): Promise<State> => {
    try {
      return await action(state, data);
    } catch (cause: unknown) {
      unstable_rethrow(cause);
      console.error("[form]", cause);
      return { ...state, error: unstable_isUnrecognizedActionError(cause) ? UPDATED : UNREACHABLE };
    }
  };
}
