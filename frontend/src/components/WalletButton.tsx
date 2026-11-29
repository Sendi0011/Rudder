"use client";

import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { Button } from "@/ui";
import { shortAddress, unichainSepolia } from "@/lib/chain";

export default function WalletButton() {
  const { address, chainId, isConnected } = useAccount();
  const { connectAsync, connectors, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  const wrongChain = isConnected && chainId !== unichainSepolia.id;
  const label = !isConnected
    ? isConnecting
      ? "Connecting…"
      : "Connect wallet"
    : wrongChain
      ? isSwitching
        ? "Switching…"
        : "Switch to Unichain Sepolia"
      : shortAddress(address);

  return (
    <div className="header-wallet__buttons">
      <Button
        variant="secondary"
        size="sm"
        disabled={isConnecting || isSwitching}
        onClick={() => {
          if (!isConnected) {
            const connector = connectors[0];
            if (connector) void connectAsync({ connector }).catch(() => undefined);
          } else if (wrongChain) {
            void switchChainAsync({ chainId: unichainSepolia.id }).catch(() => undefined);
          }
        }}
      >
        {label}
      </Button>
      {isConnected ? (
        <Button variant="quiet" size="sm" onClick={() => disconnect()}>
          Disconnect
        </Button>
      ) : null}
    </div>
  );
}
