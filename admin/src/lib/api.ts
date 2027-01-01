/** An answer of the API other than a success; `fields` maps "variants.0.priceCents" to its message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Readonly<Record<string, string>> = {},
  ) {
    super(message);
  }
}

/** True when the request may have been carried out even though it failed: sending it again could do it twice. */
export const isUnsure = (error: ApiError | undefined): boolean => error !== undefined && (error.status === 0 || error.status >= 500);

/** Sent on window once the staff member has signed in again after their session ended. */
export const SIGNED_IN_AGAIN = "nuzo:signed-in-again";

/** Sent on window once something of the shop has been changed: the menu's counters follow. */
export const SHOP_CHANGED = "nuzo:shop-changed";

interface ErrorBody {
  readonly error?: { readonly code?: string; readonly message?: string; readonly fields?: Record<string, string> };
}

const UNREACHABLE = "Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.";

/** Called when the session has ended, so that the sign-in page shows up. */
let onSignedOut: () => void = () => undefined;
export function whenSignedOut(callback: () => void): void {
  onSignedOut = callback;
}

export interface Request {
  readonly method?: "GET" | "POST" | "PUT" | "DELETE";
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Calls the API; T is the type the Go side documents for this address. */
export async function api<T>(path: string, { method = "GET", body, signal }: Request = {}): Promise<T> {
  const isForm = body instanceof FormData;
  const init: RequestInit = { method, signal: signal ?? null };
  if (body !== undefined) {
    init.body = isForm ? body : JSON.stringify(body);
    if (!isForm) init.headers = { "Content-Type": "application/json" };
  }
  const response = await fetch(`/api/admin${path}`, init).catch((cause: unknown) => {
    if (signal?.aborted) throw cause;
    throw new ApiError(0, "unreachable", UNREACHABLE);
  });
  if (!response.ok) throw await errorFrom(response);
  const text = await response.text();
  if (method !== "GET" && !path.startsWith("/session")) window.dispatchEvent(new Event(SHOP_CHANGED));
  return JSON.parse(text || "null");
}

/** Saves an export. Through here rather than a plain link, an ended session asks to sign in again. */
export async function download(path: string, fileName: string): Promise<void> {
  const response = await fetch(`/api/admin${path}`).catch(() => { throw new ApiError(0, "unreachable", UNREACHABLE); });
  if (!response.ok) throw await errorFrom(response);
  const address = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = address;
  link.download = fileName;
  link.click();
  // Once the browser has taken the file.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

async function errorFrom(response: Response): Promise<ApiError> {
  const body: ErrorBody = await response.json().catch(() => ({}));
  const { code = "unknown", message = UNREACHABLE, fields = {} } = body.error ?? {};
  if (code === "unauthorized") onSignedOut();
  return new ApiError(response.status, code, message, fields);
}

export function toApiError(cause: unknown): ApiError {
  return cause instanceof ApiError ? cause : new ApiError(0, "unknown", "Une erreur est survenue. Réessayez.");
}
