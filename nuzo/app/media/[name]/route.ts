const NAME_PATTERN = /^[0-9a-f]{64}\.(jpg|png|webp)$/;
const TIMEOUT_MS = 10_000;

const notFound = (): Response => new Response("Not found", { status: 404 });

/**
 * Photos uploaded in the back office, which stores them (backend/internal/media). The name
 * is the hash of the content: what it holds never changes.
 */
export async function GET(_request: Request, { params }: RouteContext<"/media/[name]">): Promise<Response> {
  const { name } = await params;
  const api = process.env.STAFF_API_URL;
  if (!NAME_PATTERN.test(name)) return notFound();
  if (!api) {
    console.error("[media] STAFF_API_URL is not set: uploaded photos cannot be shown.");
    return new Response("Unavailable", { status: 503 });
  }
  try {
    const stored = await fetch(new URL(`/media/${name}`, api), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (stored.status === 404) return notFound();
    if (!stored.ok) throw new Error(`status ${stored.status}`);
    return new Response(stored.body, {
      headers: {
        "Content-Type": stored.headers.get("content-type") ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (cause: unknown) {
    console.error("[media] Photo unavailable:", cause instanceof Error ? cause.message : "unknown error");
    return new Response("Unavailable", { status: 502 });
  }
}
