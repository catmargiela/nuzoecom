"use client";

import { useState } from "react";
import type { DailySales } from "@/lib/admin/dashboard";
import { formatPrice, pluralize } from "@/lib/format";

const shortDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (day: string): string => shortDay.format(new Date(`${day}T00:00:00Z`));

/** Round top of the scale just above the best day: 1, 2 or 5 times a power of ten, in euros. */
function scaleTop(maxCents: number): number {
  const euros = Math.max(maxCents / 100, 10);
  const power = 10 ** Math.floor(Math.log10(euros));
  const step = [1, 2, 5, 10].find((candidate) => candidate * power >= euros) ?? 10;
  return step * power * 100;
}

interface SalesChartProps {
  /** One entry per day, oldest first, days without sales included. */
  days: readonly DailySales[];
}

/** Daily sales as bars. Hover or touch a day for its figures; the table repeats them as text. */
export function SalesChart({ days }: SalesChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const top = scaleTop(Math.max(...days.map((day) => day.cents)));
  const sold = days.filter((day) => day.orders > 0);
  const shown = active === null ? undefined : days[active];
  const first = days[0];
  const middle = days[Math.floor(days.length / 2)];
  if (!first || !middle) return null;

  return (
    <div>
      <p className="h-5 text-ink-soft" aria-hidden="true">
        {shown ? (
          <>
            {dayLabel(shown.day)} : <strong className="text-ink">{formatPrice(shown.cents)}</strong> · {pluralize(shown.orders, "commande")}
          </>
        ) : sold.length === 0 ? (
          "Aucune vente sur la période"
        ) : (
          "Survolez ou touchez un jour pour voir le détail"
        )}
      </p>
      <div className="mt-3 flex gap-2" aria-hidden="true">
        <div className="relative h-40 min-w-0 flex-1" onPointerLeave={() => setActive(null)}>
          <span className="absolute inset-x-0 top-0 h-px bg-line" />
          <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
          <span className="absolute inset-x-0 bottom-0 h-px bg-rose" />
          <div className="relative flex h-full">
            {days.map((day, index) => (
              <div
                key={day.day}
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                className={`flex h-full flex-1 items-end justify-center px-px ${active === index ? "bg-blush" : ""}`}
              >
                {day.cents > 0 ? (
                  <span className="block w-full max-w-5 rounded-t bg-mauve" style={{ height: `max(3px, ${(day.cents / top) * 100}%)` }} />
                ) : null}
              </div>
            ))}
          </div>
        </div>
        <div className="flex h-40 flex-col justify-between text-right text-xs text-ink-soft tabular-nums">
          <span className="-mt-2">{Math.round(top / 100)} €</span>
          <span>{top / 200} €</span>
          <span className="-mb-2">0 €</span>
        </div>
      </div>
      <div className="mt-2 flex justify-between pr-10 text-xs text-ink-soft" aria-hidden="true">
        <span>{dayLabel(first.day)}</span>
        <span>{dayLabel(middle.day)}</span>
        <span>Aujourd’hui</span>
      </div>
      {sold.length > 0 ? (
        <details className="mt-3">
          <summary className="w-fit cursor-pointer text-mauve-deep underline underline-offset-4">Voir les chiffres</summary>
          <table className="mt-2 w-full max-w-md text-left tabular-nums [&_td]:py-1 [&_th]:py-1 [&_th]:font-semibold">
            <caption className="sr-only">Ventes par jour sur 30 jours, jours sans vente exclus</caption>
            <thead>
              <tr><th>Jour</th><th className="text-right">Commandes</th><th className="text-right">Ventes</th></tr>
            </thead>
            <tbody>
              {sold.toReversed().map((day) => (
                <tr key={day.day}>
                  <td>{dayLabel(day.day)}</td>
                  <td className="text-right">{day.orders}</td>
                  <td className="text-right">{formatPrice(day.cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}
    </div>
  );
}
