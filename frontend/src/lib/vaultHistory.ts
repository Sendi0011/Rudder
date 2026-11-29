"use client";

import { useQuery } from "@tanstack/react-query";
import { decodeEventLog, zeroAddress, type PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import { RudderVaultAbi, VaultMigratorAbi } from "@/abis";
import { CHAIN_ID } from "@/lib/chain";
import { vaultMigratorContract } from "@/lib/contracts/vaultMigrator";
import { deploymentBlock } from "@/lib/network";
import { snapshot } from "@/lib/snapshot";
import type { RebalanceRecord } from "@/lib/types";

export type VaultHistoryKind =
  | "deposit"
  | "withdraw"
  | "fees"
  | "rebalance"
  | "ranking"
  | "migration";

interface HistoryBase {
  vault: `0x${string}`;
  blockNumber: bigint;
  timestamp: number;
  txHash: `0x${string}`;
  logIndex: number;
  source: "live" | "snapshot";
}

export type VaultHistoryRecord = HistoryBase &
  (
    | {
        kind: "deposit";
        sender: `0x${string}`;
        recipient: `0x${string}`;
        amount0: bigint;
        amount1: bigint;
        shares: bigint;
      }
    | {
        kind: "withdraw";
        sender: `0x${string}`;
        recipient: `0x${string}`;
        shares: bigint;
        amount0: bigint;
        amount1: bigint;
        fee0: bigint;
        fee1: bigint;
      }
    | {
        kind: "fees";
        recipient: `0x${string}`;
        amount0: bigint;
        amount1: bigint;
      }
    | {
        kind: "rebalance";
        strategyId: number;
        tickLower: number;
        tickUpper: number;
        liquidity: bigint;
      }
    | {
        kind: "ranking";
        caller: `0x${string}`;
        score: bigint;
      }
    | {
        kind: "migration";
        lp: `0x${string}`;
        fromVault: `0x${string}`;
        toVault: `0x${string}`;
        shares: bigint;
        amount0: bigint;
        amount1: bigint;
      }
  );

interface VaultHistoryResponse {
  records: VaultHistoryRecord[];
  source: "live" | "snapshot";
  fallbackReason?: string;
}

const MAX_LOG_BLOCKS = 1000n;
const MAX_LOG_HISTORY = 80_000n;
const ZERO_HASH = `0x${"0".repeat(64)}` as `0x${string}`;

type ChainLog = Awaited<ReturnType<PublicClient["getLogs"]>>[number];
type DecodedLog = { eventName?: string; args?: Record<string, unknown> };

function asAddress(value: unknown): `0x${string}` {
  return typeof value === "string" && value.startsWith("0x") ? (value as `0x${string}`) : zeroAddress;
}

function asBigInt(value: unknown): bigint {
  try {
    return BigInt(value as string | number | bigint | boolean);
  } catch {
    return 0n;
  }
}

function asNumber(value: unknown): number {
  const big = asBigInt(value);
  return big > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(big);
}

function startBlock(latest: bigint): bigint {
  const registryStart = deploymentBlock("strategyRegistry");
  const activityStart = deploymentBlock("activityStart");
  const start = registryStart > activityStart ? registryStart : activityStart;
  const lowerBound = latest > MAX_LOG_HISTORY ? latest - MAX_LOG_HISTORY : 0n;
  return start > lowerBound ? start : lowerBound;
}

function logWindows(from: bigint, to: bigint): { from: bigint; to: bigint }[] {
  const windows: { from: bigint; to: bigint }[] = [];
  for (let start = from; start <= to; start += MAX_LOG_BLOCKS + 1n) {
    windows.push({ from: start, to: start + MAX_LOG_BLOCKS > to ? to : start + MAX_LOG_BLOCKS });
  }
  return windows;
}

function decode(log: ChainLog, abi: typeof RudderVaultAbi | typeof VaultMigratorAbi): DecodedLog | null {
  try {
    const result = decodeEventLog({
      abi,
      data: log.data,
      topics: log.topics,
      strict: false,
    });
    if (!result.eventName) return null;
    return { eventName: result.eventName, args: (result.args ?? {}) as Record<string, unknown> };
  } catch {
    return null;
  }
}

function base(log: ChainLog, vault: `0x${string}`, timestamps: Map<bigint, number>): HistoryBase {
  const blockNumber = log.blockNumber ?? 0n;
  return {
    vault,
    blockNumber,
    timestamp: timestamps.get(blockNumber) ?? 0,
    txHash: log.transactionHash ?? ZERO_HASH,
    logIndex: log.logIndex ?? 0,
    source: "live",
  };
}

function fromVaultLog(
  log: ChainLog,
  vault: `0x${string}`,
  timestamps: Map<bigint, number>,
): VaultHistoryRecord | null {
  const decoded = decode(log, RudderVaultAbi);
  if (!decoded?.eventName || !decoded.args) return null;
  const args = decoded.args;
  const common = base(log, vault, timestamps);

  if (decoded.eventName === "Deposit") {
    return {
      ...common,
      kind: "deposit",
      sender: asAddress(args.sender),
      recipient: asAddress(args.recipient),
      amount0: asBigInt(args.amount0),
      amount1: asBigInt(args.amount1),
      shares: asBigInt(args.shares),
    };
  }
  if (decoded.eventName === "Withdraw") {
    return {
      ...common,
      kind: "withdraw",
      sender: asAddress(args.sender),
      recipient: asAddress(args.recipient),
      shares: asBigInt(args.shares),
      amount0: asBigInt(args.amount0),
      amount1: asBigInt(args.amount1),
      fee0: asBigInt(args.fee0),
      fee1: asBigInt(args.fee1),
    };
  }
  if (decoded.eventName === "FeesClaimed") {
    return {
      ...common,
      kind: "fees",
      recipient: asAddress(args.recipient),
      amount0: asBigInt(args.amount0),
      amount1: asBigInt(args.amount1),
    };
  }
  if (decoded.eventName === "Rebalance") {
    return {
      ...common,
      kind: "rebalance",
      strategyId: asNumber(args.strategyId),
      tickLower: asNumber(args.tickLower),
      tickUpper: asNumber(args.tickUpper),
      liquidity: asBigInt(args.liquidity),
    };
  }
  if (decoded.eventName === "AlphaPoked") {
    return {
      ...common,
      kind: "ranking",
      caller: asAddress(args.caller),
      score: asBigInt(args.cumulativeAlpha),
    };
  }
  return null;
}

function fromMigrationLog(
  log: ChainLog,
  vault: `0x${string}`,
  timestamps: Map<bigint, number>,
): VaultHistoryRecord | null {
  const decoded = decode(log, VaultMigratorAbi);
  if (decoded?.eventName !== "Migrated" || !decoded.args) return null;
  const args = decoded.args;
  const fromVault = asAddress(args.fromVault);
  const toVault = asAddress(args.toVault);
  const target = vault.toLowerCase();
  if (fromVault.toLowerCase() !== target && toVault.toLowerCase() !== target) return null;
  return {
    ...base(log, vault, timestamps),
    kind: "migration",
    lp: asAddress(args.lp),
    fromVault,
    toVault,
    shares: asBigInt(args.shares),
    amount0: asBigInt(args.amount0),
    amount1: asBigInt(args.amount1),
  };
}

function snapshotRebalances(vault: `0x${string}`): VaultHistoryRecord[] {
  const target = vault.toLowerCase();
  return snapshot.rebalances
    .filter((entry: RebalanceRecord) => entry.vault.toLowerCase() === target)
    .map((entry) => ({
      vault,
      blockNumber: entry.blockNumber,
      timestamp: entry.timestamp,
      txHash: entry.txHash,
      logIndex: 0,
      source: "snapshot" as const,
      kind: "rebalance" as const,
      strategyId: entry.strategyId,
      tickLower: entry.tickLower,
      tickUpper: entry.tickUpper,
      liquidity: entry.liquidity,
    }));
}

async function readTimestamps(client: PublicClient, logs: ChainLog[]): Promise<Map<bigint, number>> {
  const blockNumbers = [...new Set(logs.map((log) => log.blockNumber).filter((value): value is bigint => value !== null))];
  const timestamps = new Map<bigint, number>();
  for (let index = 0; index < blockNumbers.length; index += 20) {
    const group = blockNumbers.slice(index, index + 20);
    const blocks = await Promise.all(
      group.map((blockNumber) => client.getBlock({ blockNumber }).catch(() => null)),
    );
    blocks.forEach((block, offset) => {
      const number = group[offset];
      if (number !== undefined) timestamps.set(number, Number(block?.timestamp ?? 0n));
    });
  }
  return timestamps;
}

async function fetchHistory(client: PublicClient, vault: `0x${string}`): Promise<VaultHistoryRecord[]> {
  const latest = await client.getBlockNumber();
  const from = startBlock(latest);
  if (from > latest) return [];
  const windows = logWindows(from, latest);
  const migrator = vaultMigratorContract.address;
  const hasMigrator = migrator !== zeroAddress;
  const logs: ChainLog[] = [];

  for (let index = 0; index < windows.length; index += 6) {
    const group = windows.slice(index, index + 6);
    const batches = await Promise.all(
      group.flatMap((window) => {
        const requests = [
          client.getLogs({ address: vault, fromBlock: window.from, toBlock: window.to }).catch(() => []),
        ];
        if (hasMigrator) {
          requests.push(
            client
              .getLogs({ address: migrator, fromBlock: window.from, toBlock: window.to })
              .catch(() => []),
          );
        }
        return requests;
      }),
    );
    logs.push(...batches.flat());
  }

  const timestamps = await readTimestamps(client, logs);
  const records = logs
    .map((log) => {
      if (log.address.toLowerCase() === vault.toLowerCase()) {
        return fromVaultLog(log, vault, timestamps);
      }
      return fromMigrationLog(log, vault, timestamps);
    })
    .filter((record): record is VaultHistoryRecord => record !== null);

  return records.sort((left, right) => {
    if (left.blockNumber === right.blockNumber) return right.logIndex - left.logIndex;
    return left.blockNumber > right.blockNumber ? -1 : 1;
  });
}

export function useVaultHistory(vault?: `0x${string}`) {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const query = useQuery<VaultHistoryResponse>({
    queryKey: ["rudder", "vault-history", CHAIN_ID, vault?.toLowerCase() ?? "none"],
    enabled: Boolean(client && vault),
    queryFn: async () => {
      if (!client || !vault) return { records: [], source: "snapshot" as const };
      try {
        return { records: await fetchHistory(client, vault), source: "live" as const };
      } catch (error) {
        return {
          records: snapshotRebalances(vault),
          source: "snapshot" as const,
          fallbackReason: error instanceof Error ? error.message : "Activity read failed",
        };
      }
    },
  });

  const message = query.data?.fallbackReason;
  const error = query.error instanceof Error ? query.error.message : message;
  return {
    records: query.data?.records ?? [],
    source: query.data?.source ?? "snapshot",
    isLoading: query.isLoading,
    isError: Boolean(error),
    ...(error ? { error } : {}),
    refetch: query.refetch,
  };
}

export default useVaultHistory;
