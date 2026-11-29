"use client";

import { useAccount, useSwitchChain } from "wagmi";
import deployments from "@/data/deployments.json";
import { CHAIN_ID } from "@/lib/chain";

type DeploymentExtras = {
  blocks?: Record<string, number | null>;
  deployedCommit?: string;
};

const deploymentExtras = deployments as DeploymentExtras;

export const DEPLOYMENT_BLOCKS: Record<string, number | null> = deploymentExtras.blocks ?? {};
export const DEPLOYED_COMMIT: string = deploymentExtras.deployedCommit ?? "";

export function deploymentBlock(
  key: keyof typeof DEPLOYMENT_BLOCKS = "strategyRegistry",
): bigint {
  const block = DEPLOYMENT_BLOCKS[key ?? "strategyRegistry"];
  return typeof block === "number" ? BigInt(block) : 0n;
}

export function isChainSupported(chainId?: number | null): boolean {
  return chainId === CHAIN_ID;
}

export function useNetworkGuard(): {
  isConnected: boolean;
  chainId: number | undefined;
  wrongChain: boolean;
  message?: string;
  switchChain: () => void;
  switching: boolean;
} {
  const { isConnected, chainId } = useAccount();
  const { mutate, isPending } = useSwitchChain();
  const wrongChain = isConnected && chainId !== undefined && !isChainSupported(chainId);
  return {
    isConnected: Boolean(isConnected),
    chainId,
    wrongChain,
    ...(wrongChain
      ? { message: `Switch your wallet to Unichain Sepolia (chain ${CHAIN_ID}) to continue.` }
      : {}),
    switchChain: () => {
      if (isConnected) mutate({ chainId: CHAIN_ID });
    },
    switching: isPending,
  };
}

export function readonlyNotice(
  source: string | undefined,
  fallbackReason?: string | undefined,
): string | undefined {
  if (source === "snapshot" && fallbackReason) {
    return `Recorded snapshot: ${fallbackReason}`;
  }
  return undefined;
}
