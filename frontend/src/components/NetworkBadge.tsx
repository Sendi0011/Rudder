"use client";

import { CHAIN_ID } from "@/lib/chain";
import { useNetworkGuard } from "@/lib/network";

export default function NetworkBadge() {
  const { isConnected, chainId, wrongChain } = useNetworkGuard();
  const label = !isConnected
    ? "Network: Unichain Sepolia"
    : wrongChain
      ? `Network: chain ${chainId ?? "--"}`
      : `Network: Unichain Sepolia (${CHAIN_ID})`;

  return (
    <span className={`network-badge ${wrongChain ? "network-badge--wrong" : ""}`}>
      {label}
    </span>
  );
}
