import type { ReactNode } from "react";
import { Link } from "react-router";
import { Card } from "./ui";

export interface Metric {
  readonly label: string;
  readonly value: ReactNode;
  readonly note?: ReactNode;
  readonly to?: string;
}

/** Key figures side by side in one card. */
export function Metrics({ items }: { readonly items: readonly Metric[] }) {
  return (
    <Card flush>
      <ul className="plain-list metrics">
        {items.map(({ label, value, note, to }) => {
          const body = <><span className="metric-label">{label}</span><span className="metric-value">{value}</span>{note}</>;
          return <li key={label}>{to ? <Link to={to} className="metric">{body}</Link> : <div className="metric">{body}</div>}</li>;
        })}
      </ul>
    </Card>
  );
}
