import type { NextRequest } from "next/server";
import { MAX_EXPORT_ROWS, ordersCsv } from "@/lib/admin/orders-csv";
import { adminFromSession } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { orderFilterFrom } from "@/lib/orders/status";

/** Download of the orders (current status filter) as a CSV file. Admins only. */
export async function GET(request: NextRequest): Promise<Response> {
  if (!(await adminFromSession())) return new Response("Not found", { status: 404 });
  const db = getDb();
  if (!db) return new Response("Database unavailable", { status: 503 });
  const filter = orderFilterFrom(request.nextUrl.searchParams.get("statut"));
  const { csv, rows } = await ordersCsv(db, filter);
  // Trace of every export of customer data, without the data itself.
  console.info(`[admin] Orders exported: filter=${filter.slug} rows=${rows}${rows >= MAX_EXPORT_ROWS ? " (truncated)" : ""}`);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nuzo-commandes-${filter.slug}-${day}.csv"`,
      "Cache-Control": "private, no-store",
      ...(rows >= MAX_EXPORT_ROWS ? { "X-Export-Truncated": String(MAX_EXPORT_ROWS) } : {}),
    },
  });
}
