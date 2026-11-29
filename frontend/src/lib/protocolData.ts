"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { CHAIN_ID, poolKey } from "@/lib/chain";
import { rudderHookReads } from "@/lib/contracts/rudderHook";
import { strategyRegistryContract } from "@/lib/contracts/strategyRegistry";
import { vaultFactoryReads } from "@/lib/contracts/vaultFactory";
import { DEPLOYED_COMMIT, DEPLOYMENT_BLOCKS } from "@/lib/network";

type Address = `0x${string}`;

export interface ProtocolSnapshot {
  paused: boolean | null;
  owner: Address | null;
  hookFactory: Address | null;
  registryFactory: Address | null;
  factoryHook: Address | null;
  factoryRegistry: Address | null;
  oracleReady: boolean | null;
  observations: bigint | null;
  lastObservationTimestamp: number | null;
  lastTickCumulative: bigint | null;
  maxObservationAge: number | null;
  twapWindow: number | null;
  capacity: number | null;
  deployedCommit: string | null;
  blocks: Record<string, number | null>;
}

export interface ProtocolView extends ProtocolSnapshot {
  lastObservationAge: number | null;
}

const EMPTY_SNAPSHOT: ProtocolSnapshot = {
  paused: null,
  owner: null,
  hookFactory: null,
  registryFactory: null,
  factoryHook: null,
  factoryRegistry: null,
  oracleReady: null,
  observations: null,
  lastObservationTimestamp: null,
  lastTickCumulative: null,
  maxObservationAge: null,
  twapWindow: null,
  capacity: null,
  deployedCommit: DEPLOYED_COMMIT || null,
  blocks: { ...DEPLOYMENT_BLOCKS },
};

function optional<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch(() => null);
}

export function useProtocolData(): {
  data: ProtocolView;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error?: string;
  refetch: () => Promise<unknown>;
} {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Math.floor(Date.now() / 1000));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const query = useQuery<ProtocolSnapshot>({
    queryKey: ["rudder", "protocol", CHAIN_ID],
    enabled: Boolean(client),
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!client) return EMPTY_SNAPSHOT;
      const [
        paused,
        owner,
        hookFactory,
        registryFactory,
        factoryHook,
        factoryRegistry,
        ready,
        observations,
        lastObservation,
        maxAge,
        twapWindow,
        capacity,
      ] = await Promise.all([
        optional(rudderHookReads.paused(client)),
        optional(rudderHookReads.owner(client)),
        optional(rudderHookReads.vaultFactory(client)),
        optional(
          client.readContract({
            address: strategyRegistryContract.address,
            abi: strategyRegistryContract.abi,
            functionName: "factory",
          }),
        ),
        optional(vaultFactoryReads.hook(client)),
        optional(vaultFactoryReads.registry(client)),
        optional(rudderHookReads.isOracleReady(client, poolKey)),
        optional(rudderHookReads.observationCount(client, poolKey)),
        optional(rudderHookReads.getLastObservation(client, poolKey)),
        optional(rudderHookReads.maxObservationAge(client)),
        optional(rudderHookReads.twapWindow(client)),
        optional(rudderHookReads.capacity(client)),
      ]);

      return {
        paused,
        owner,
        hookFactory,
        registryFactory,
        factoryHook,
        factoryRegistry,
        oracleReady: ready,
        observations,
        lastObservationTimestamp: lastObservation ? lastObservation.ts : null,
        lastTickCumulative: lastObservation ? lastObservation.tickCumulative : null,
        maxObservationAge: maxAge === null ? null : Number(maxAge),
        twapWindow,
        capacity,
        deployedCommit: DEPLOYED_COMMIT || null,
        blocks: { ...DEPLOYMENT_BLOCKS },
      };
    },
  });

  const reads = query.data ?? EMPTY_SNAPSHOT;
  const lastObservationAge =
    now !== null && reads.lastObservationTimestamp !== null
      ? Math.max(0, now - reads.lastObservationTimestamp)
      : null;

  return {
    data: { ...reads, lastObservationAge },
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    ...(query.error ? { error: query.error.message } : {}),
    refetch: query.refetch,
  };
}
