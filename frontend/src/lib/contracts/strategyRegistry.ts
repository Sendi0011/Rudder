import type { PublicClient } from "viem";
import { StrategyRegistryAbi } from "@/abis/StrategyRegistry";
import { addresses } from "@/lib/chain";
import type { ContractCall } from "@/lib/contracts/types";
import type { Envelope } from "@/lib/types";

export const strategyRegistryContract = {
  name: "StrategyRegistry",
  address: addresses.registry,
  abi: StrategyRegistryAbi,
} as const;

export type EnvelopeTuple = readonly [bigint, bigint, bigint, bigint, bigint, bigint, bigint];

function envelopeNumber(value: unknown): number {
  return typeof value === "bigint" ? Number(value) : Number(value ?? 0);
}

export function toEnvelopeTuple(envelope: Envelope): EnvelopeTuple {
  return [
    BigInt(envelope.maxRangeWidth),
    BigInt(envelope.maxCenterShift),
    BigInt(envelope.maxTwapDistanceTicks),
    BigInt(envelope.minRebalanceInterval),
    BigInt(envelope.maxPriceImpactBps),
    BigInt(envelope.maxNavLossBps),
    BigInt(envelope.maxDailyNavLossBps),
  ];
}

type EnvelopeFields = {
  maxRangeWidth: number;
  maxCenterShift: number;
  maxTwapDistanceTicks: number;
  minRebalanceInterval: number;
  maxPriceImpactBps: number;
  maxNavLossBps: number;
  maxDailyNavLossBps: number;
};

function envelopeValues(fields: EnvelopeFields): readonly unknown[] {
  return [
    fields.maxRangeWidth,
    fields.maxCenterShift,
    fields.maxTwapDistanceTicks,
    fields.minRebalanceInterval,
    fields.maxPriceImpactBps,
    fields.maxNavLossBps,
    fields.maxDailyNavLossBps,
  ];
}

export function fromEnvelopeTuple(tuple: readonly unknown[]): Envelope {
  const [
    maxRangeWidth,
    maxCenterShift,
    maxTwapDistanceTicks,
    minRebalanceInterval,
    maxPriceImpactBps,
    maxNavLossBps,
    maxDailyNavLossBps,
  ] = tuple;
  return {
    maxRangeWidth: envelopeNumber(maxRangeWidth),
    maxCenterShift: envelopeNumber(maxCenterShift),
    maxTwapDistanceTicks: envelopeNumber(maxTwapDistanceTicks),
    minRebalanceInterval: envelopeNumber(minRebalanceInterval),
    maxPriceImpactBps: envelopeNumber(maxPriceImpactBps),
    maxNavLossBps: envelopeNumber(maxNavLossBps),
    maxDailyNavLossBps: envelopeNumber(maxDailyNavLossBps),
  };
}

export const strategyRegistryReads = {
  async getEnvelope(client: PublicClient, id: bigint): Promise<Envelope> {
    const tuple = await client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "getEnvelope",
      args: [id],
    });
    return fromEnvelopeTuple(envelopeValues(tuple));
  },
  async getCurator(client: PublicClient, id: bigint): Promise<`0x${string}`> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "getCurator",
      args: [id],
    });
  },
  async isCurator(client: PublicClient, id: bigint, who: `0x${string}`): Promise<boolean> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "isCurator",
      args: [id, who],
    });
  },
  async pendingEnvelope(
    client: PublicClient,
    id: bigint,
  ): Promise<{ envelope: Envelope; unlockTime: bigint }> {
    const [envelope, unlockTime] = await client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "pendingEnvelope",
      args: [id],
    });
    return { envelope: fromEnvelopeTuple(envelopeValues(envelope)), unlockTime };
  },
  async leaderboard(
    client: PublicClient,
    limit: bigint,
  ): Promise<{ ids: readonly bigint[]; scores: readonly bigint[] }> {
    const [ids, scores] = await client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "leaderboard",
      args: [limit],
    });
    return { ids: ids ?? [], scores: scores ?? [] };
  },
  async rankedCount(client: PublicClient): Promise<bigint> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "rankedCount",
    });
  },
  async nextStrategyId(client: PublicClient): Promise<bigint> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "nextStrategyId",
    });
  },
  async strategyVault(client: PublicClient, id: bigint): Promise<`0x${string}`> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "strategyVault",
      args: [id],
    });
  },
  async getAlpha(client: PublicClient, id: bigint): Promise<bigint> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "getAlpha",
      args: [id],
    });
  },
  async loosenDelay(client: PublicClient): Promise<bigint> {
    return client.readContract({
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "LOOSEN_DELAY",
    });
  },
};

export const strategyRegistryCalls = {
  registerStrategy(envelope: Envelope): ContractCall {
    return {
      contract: "StrategyRegistry",
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "registerStrategy",
      args: [toEnvelopeTuple(envelope)],
    };
  },
  tightenEnvelope(id: bigint, envelope: Envelope): ContractCall {
    return {
      contract: "StrategyRegistry",
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "tightenEnvelope",
      args: [id, toEnvelopeTuple(envelope)],
    };
  },
  queueLoosenEnvelope(id: bigint, envelope: Envelope): ContractCall {
    return {
      contract: "StrategyRegistry",
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "queueLoosenEnvelope",
      args: [id, toEnvelopeTuple(envelope)],
    };
  },
  applyLoosenEnvelope(id: bigint): ContractCall {
    return {
      contract: "StrategyRegistry",
      address: strategyRegistryContract.address,
      abi: strategyRegistryContract.abi,
      functionName: "applyLoosenEnvelope",
      args: [id],
    };
  },
};
