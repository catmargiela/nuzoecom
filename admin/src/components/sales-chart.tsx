import { useState } from "react";
import { formatCents, formatDay, plural } from "../lib/format";
import type { Overview } from "../lib/types";

/** One column per day. The day under the pointer, or reached with the arrows, is told above the plot. */
export function SalesChart({ days }: { readonly days: Overview["days"] }) {
  const [active, setActive] = useState<number>();
  const top = Math.max(...days.map((day) => day.salesCents), 1);
  const shown = active === undefined ? undefined : days[active];
  const move = (step: number) => setActive((index) => Math.min(days.length - 1, Math.max(0, (index ?? days.length) + step)));
  return (
    <figure className="chart">
      <figcaption className="small muted" aria-live="polite">
        {shown ? <><strong>{formatDay(shown.day)}</strong> · {formatCents(shown.salesCents)} · {plural(shown.orders, "commande")}</> : `Ventes par jour · maximum ${formatCents(top === 1 ? 0 : top)}`}
      </figcaption>
      <div className="chart-plot" tabIndex={0} role="group" aria-label="Ventes par jour, flèches gauche et droite pour parcourir"
        onPointerLeave={() => setActive(undefined)} onBlur={() => setActive(undefined)}
        onKeyDown={(event) => { if (event.key === "ArrowLeft") move(-1); if (event.key === "ArrowRight") move(1); }}>
        {days.map((day, index) => (
          <div key={day.day} className={index === active ? "chart-slot chart-slot-active" : "chart-slot"} onPointerEnter={() => setActive(index)}>
            {day.salesCents > 0 && <div className="chart-bar" style={{ height: `${(day.salesCents / top) * 100}%` }} />}
          </div>
        ))}
      </div>
      <div className="chart-axis small muted"><span>{formatDay(days[0]?.day ?? "")}</span><span>Aujourd’hui</span></div>
      <details className="small"><summary>Voir en tableau</summary>
        <table><thead><tr><th>Jour</th><th className="right">Commandes</th><th className="right">Ventes</th></tr></thead>
          <tbody>{days.filter((day) => day.orders > 0).map((day) => <tr key={day.day}><td>{formatDay(day.day)}</td><td className="right">{day.orders}</td><td className="right">{formatCents(day.salesCents)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
