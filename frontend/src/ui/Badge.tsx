import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "positive" | "warning" | "danger";

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

export function Badge({ tone = "neutral", children }: BadgeProps) {
  const className = ["ui-badge", tone === "neutral" ? null : `ui-badge--${tone}`]
    .filter(Boolean)
    .join(" ");

  return <span className={className}>{children}</span>;
}

export default Badge;
