"use client";

import { useEffect, useRef, useState } from "react";

export interface CopyAddressProps {
  address: string;
  label?: string;
}

export function CopyAddress({ address, label }: CopyAddressProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <span className="ui-copy">
      <span className="ui-copy__label" title={address}>
        {label ?? address}
      </span>
      <button
        type="button"
        className="ui-copy__button"
        data-copied={copied}
        onClick={copyAddress}
        aria-label={`Copy address ${address}`}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </span>
  );
}

export default CopyAddress;
