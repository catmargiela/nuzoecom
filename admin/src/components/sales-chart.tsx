import { useState } from "react";
import { scaleTop } from "../lib/chart-scale";
import { formatCents, formatDay, plural } from "../lib/format";
import type { Overview } from "../lib/types";

/** One column per day. The day under the pointer, or reached with the arrows, is told above the plot. */
export function SalesChart({ days }: { readonly days: Overview["days"] }) {
  const [active, setActive] = useState<number>();
  const top = scaleTop(Math.max(0, ...days.map((day) => day.salesCents)));
  const sold = days.filter((day) => day.orders > 0);
  const shown = active === undefined ? undefined : days[active];
  const move = (step: number) => setActive((index) => Math.min(days.length - 1, Math.max(0, (index ?? days.length) + step)));
  return (
    <figure className="chart">
      <figcaption className="muted" aria-live="polite">
        {shown ? <>{formatDay(shown.day)} : <strong>{formatCents(shown.salesCents)}</strong> · {plural(shown.orders, "commande")}</> : sold.length === 0 ? "Aucune vente sur la période" : "Survolez ou touchez un jour pour voir le détail"}
      </figcaption>
      <div className="chart-area">
        <div className="chart-plot" tabIndex={0} role="group" aria-label="Ventes par jour, flèches gauche et droite pour parcourir"
          onPointerLeave={(event) => { if (event.pointerType === "mouse") setActive(undefined); }} onBlur={() => setActive(undefined)}
          onKeyDown={(event) => { if (event.key === "ArrowLeft") move(-1); if (event.key === "ArrowRight") move(1); }}>
          {days.map((day, index) => (
            <div key={day.day} className={index === active ? "chart-slot chart-slot-active" : "chart-slot"} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
              {day.salesCents > 0 && <div className="chart-bar" style={{ height: `${(day.salesCents / top) * 100}%` }} />}
            </div>
          ))}
        </div>
        <div className="chart-scale small muted" aria-hidden><span>{top / 100} €</span><span>{top / 200} €</span><span>0 €</span></div>
      </div>
      <div className="chart-axis small muted" aria-hidden><span>{formatDay(days[0]?.day ?? "")}</span><span>{formatDay(days[Math.floor(days.length / 2)]?.day ?? "")}</span><span>Aujourd’hui</span></div>
      {sold.length > 0 && (
        <details><summary>Voir les chiffres</summary>
          <table><thead><tr><th>Jour</th><th className="right">Commandes</th><th className="right">Ventes</th></tr></thead>
            <tbody>{sold.toReversed().map((day) => <tr key={day.day}><td>{formatDay(day.day)}</td><td className="right">{day.orders}</td><td className="right">{formatCents(day.salesCents)}</td></tr>)}</tbody></table>
        </details>
      )}
    </figure>
  );
}
