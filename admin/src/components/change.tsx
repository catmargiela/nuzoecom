/** Compares a figure with the same number of days before. */
export function Change({ now, before, days }: { readonly now: number; readonly before: number; readonly days: number }) {
  if (before === 0) return <span className="muted small">Rien à comparer sur les {days} jours précédents</span>;
  const percent = Math.round(((now - before) / before) * 100);
  return <span className="muted small">{percent >= 0 ? "▲" : "▼"} {Math.abs(percent)} % par rapport aux {days} jours précédents</span>;
}
