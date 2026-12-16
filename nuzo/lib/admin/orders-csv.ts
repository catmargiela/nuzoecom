import "server-only";
import { desc, inArray } from "drizzle-orm";
import type { Database } from "../db/client";
import { orders } from "../db/schema";
import type { OrderFilter } from "../orders/status";
import { STATUS_LABELS } from "../orders/status";

/** Exports stop here; the route says so when it happens. */
export const MAX_EXPORT_ROWS = 5000;

const HEADER = [
  "Numéro", "Date", "Statut", "Client", "E-mail", "Téléphone", "Adresse", "Complément",
  "Code postal", "Ville", "Pays", "Sous-total (€)", "Livraison (€)", "Total (€)", "Transporteur", "Suivi", "Note interne",
];

/**
 * One CSV cell. Quotes every value, and prefixes values a spreadsheet would run as a
 * formula (=, +, -, @) so customer-typed text cannot execute in Excel.
 */
function cell(value: string | number | null): string {
  const raw = value === null ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Phone numbers keep their "+": a strictly checked number is written as a text formula
 * (="+33…") so Excel neither runs it nor turns it into a number. Anything else goes
 * through the usual escaping.
 */
function phoneCell(phone: string | null): string {
  const compact = phone?.replace(/[\s.()-]/g, "") ?? "";
  return /^\+?\d{6,15}$/.test(compact) ? `"=""${compact}"""` : cell(phone);
}

const PHONE_COLUMN = HEADER.indexOf("Téléphone");

const euros = (cents: number): string => (cents / 100).toFixed(2).replace(".", ",");

const parisDate = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

/** Orders as a CSV file for Excel (semicolon-separated, UTF-8 with BOM). */
export async function ordersCsv(db: Database, filter: OrderFilter): Promise<{ csv: string; rows: number }> {
  const rows = await db
    .select()
    .from(orders)
    .where(filter.statuses ? inArray(orders.status, [...filter.statuses]) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(MAX_EXPORT_ROWS);
  const lines = rows.map((order) =>
    [
      order.number,
      parisDate.format(order.createdAt),
      STATUS_LABELS[order.status],
      order.customerName,
      order.email,
      order.phone,
      order.shippingLine1,
      order.shippingLine2,
      order.shippingPostalCode,
      order.shippingCity,
      order.shippingCountry,
      euros(order.subtotalCents),
      euros(order.shippingCents),
      euros(order.totalCents),
      order.carrier,
      order.trackingNumber,
      order.adminNote,
    ]
      .map((value, index) => (index === PHONE_COLUMN ? phoneCell(order.phone) : cell(value)))
      .join(";"),
  );
  // \uFEFF (byte order mark) makes Excel read the file as UTF-8.
  return { csv: `\uFEFF${[HEADER.map(cell).join(";"), ...lines].join("\r\n")}\r\n`, rows: rows.length };
}
