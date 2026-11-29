import type { ReactNode } from "react";

export type StatTone = "neutral" | "positive" | "warning" | "danger";

export interface StatProps {
  label: string;
  value: ReactNode;
  footnote?: string;
  tone?: StatTone;
}

export function Stat({ label, value, footnote, tone = "neutral" }: StatProps) {
  const className = ["ui-stat", tone === "neutral" ? null : `ui-stat--${tone}`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      <span className="ui-stat__label">{label}</span>
      <p className="ui-stat__value">{value}</p>
      {footnote ? <p className="ui-stat__footnote">{footnote}</p> : null}
    </div>
  );
}

export default Stat;
