import type { ReactNode } from "react";

export type CalloutTone = "info" | "warning" | "danger" | "success";

export interface CalloutProps {
  tone?: CalloutTone;
  title?: string;
  children: ReactNode;
}

export function Callout({ tone = "info", title, children }: CalloutProps) {
  return (
    <aside className={["ui-callout", `ui-callout--${tone}`].join(" ")}>
      {title ? <p className="ui-callout__title">{title}</p> : null}
      <div className="ui-callout__body">{children}</div>
    </aside>
  );
}

export default Callout;
