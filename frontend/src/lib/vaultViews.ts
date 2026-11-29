"use client";

import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { CHAIN_ID, poolKey } from "@/lib/chain";
import { rudderHookReads, rudderVaultReads, vaultFactoryReads } from "@/lib/contracts";
import type { ChainSnapshot, Envelope } from "@/lib/types";

export type VaultStatus = "New" | "Oracle stale";

export interface VaultSummary {
  id: number;
  vault: `0x${string}`;
  score: bigint;
  deposits: bigint;
  limits: Envelope;
  feeCapBps: number | null;
  protocolMaxFeeBps: number | null;
  statuses: VaultStatus[];
}

interface VaultSummaryReads {
  feeCaps: Record<number, number>;
  protocolMaxFeeBps: number;
  oracleReady: boolean;
}

export function useVaultSummaries(
  curators: ChainSnapshot["curators"],
  oracle?: ChainSnapshot["oracle"],
) {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const ids = curators.map((entry) => entry.id).join(",");

  const query = useQuery<VaultSummaryReads>({
    queryKey: ["rudder", "vault-summaries", CHAIN_ID, ids, oracle?.ready ?? "unknown"],
    enabled: Boolean(client && curators.length > 0),
    queryFn: async () => {
      if (!client) throw new Error("Public client is unavailable");
      const results = await Promise.all([
        vaultFactoryReads.protocolMaxFeeBps(client),
        rudderHookReads.isOracleReady(client, poolKey),
        ...curators.map((entry) => rudderVaultReads.feeCapBps(client, entry.vault)),
      ]);
      const protocolMaxFeeBps = results[0];
      const oracleReady = results[1];
      if (typeof protocolMaxFeeBps !== "number" || typeof oracleReady !== "boolean") {
        throw new Error("Incomplete vault read");
      }
      const feeCaps: Record<number, number> = {};
      curators.forEach((entry, index) => {
        const value = results[index + 2];
        if (typeof value === "number") feeCaps[entry.id] = value;
      });
      return { feeCaps, protocolMaxFeeBps, oracleReady };
    },
  });

  const reads = query.data;
  const resolvedOracleReady = reads?.oracleReady ?? oracle?.ready;
  const summaries = curators.map((entry): VaultSummary => {
    const statuses: VaultStatus[] = [];
    if (entry.alphaSamples === 0n) statuses.push("New");
    if (resolvedOracleReady === false) statuses.push("Oracle stale");
    return {
      id: entry.id,
      vault: entry.vault,
      score: entry.alpha,
      deposits: entry.shares,
      limits: entry.envelope,
      feeCapBps: reads?.feeCaps[entry.id] ?? null,
      protocolMaxFeeBps: reads?.protocolMaxFeeBps ?? null,
      statuses,
    };
  });

  return {
    summaries,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
