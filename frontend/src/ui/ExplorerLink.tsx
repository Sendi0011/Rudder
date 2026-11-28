import type { ReactNode } from "react";

export interface ExplorerLinkProps {
  href: string;
  children: ReactNode;
}

export function ExplorerLink({ href, children }: ExplorerLinkProps) {
  return (
    <a className="ui-explorer-link" href={href} target="_blank" rel="noreferrer">
      {children}
      <span className="ui-explorer-link__mark" aria-hidden="true">
        ↗
      </span>
    </a>
  );
}

export default ExplorerLink;
