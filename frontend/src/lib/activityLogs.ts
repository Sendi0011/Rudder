"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { decodeEventLog, zeroAddress, type Abi, type PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import {
  RudderVaultAbi,
  StrategyRegistryAbi,
  VaultFactoryAbi,
  VaultMigratorAbi,
} from "@/abis";
import { addresses, CHAIN_ID, migratorAddress } from "@/lib/chain";
import { deploymentBlock } from "@/lib/network";

export type ActivityKind =
  | "registration"
  | "vault"
  | "limits"
  | "rebalance"
  | "deposit"
  | "withdraw"
  | "fees"
  | "ranking"
  | "loss"
  | "migration";

export type ActivityFilter = ActivityKind | "all";

export const ACTIVITY_PAGE_SIZE = 12;

const MAX_LOG_BLOCKS = 1000n;
const WINDOW_BATCH = 8;
const ZERO_HASH = `0x${"0".repeat(64)}` as `0x${string}`;
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE = BigInt(Number.MIN_SAFE_INTEGER);

const EVENT_LABELS: Record<string, string> = {
  StrategyRegistered: "Strategy registered",
  VaultCreated: "Vault created",
  EnvelopeTightened: "Published limits tightened",
  EnvelopeLooseningQueued: "Loosening queued",
  EnvelopeLooseningApplied: "Loosening applied",
  Rebalance: "Range rebalanced",
  Deposit: "Deposit",
  Withdraw: "Withdrawal",
  FeesClaimed: "Fees claimed",
  AlphaPoked: "Ranking update",
  AlphaCheckpointed: "Ranking update",
  LossBucketUpdated: "Loss budget updated",
  Migrated: "Position migrated",
};

interface LogSource {
  address: `0x${string}`;
  abi: Abi;
}

const SOURCES: LogSource[] = [
  { address: addresses.registry, abi: StrategyRegistryAbi as Abi },
  { address: addresses.factory, abi: VaultFactoryAbi as Abi },
  ...addresses.vaults.map((address) => ({ address, abi: RudderVaultAbi as Abi })),
  ...(migratorAddress && migratorAddress !== zeroAddress
    ? [{ address: migratorAddress, abi: VaultMigratorAbi as Abi }]
    : []),
];

const SOURCE_ADDRESSES = SOURCES.map((source) => source.address);
const ABI_BY_ADDRESS = new Map(SOURCES.map((source) => [source.address.toLowerCase(), source.abi]));

type ChainLog = Awaited<ReturnType<PublicClient["getLogs"]>>[number];

interface ActivityBase {
  id: string;
  eventName: string;
  label: string;
  address: `0x${string}`;
  blockNumber: bigint;
  timestamp: number;
  txHash: `0x${string}`;
  logIndex: number;
}

export type ActivityLog = ActivityBase &
  (
    | { kind: "registration"; strategyId: number; curator: `0x${string}` }
    | { kind: "vault"; strategyId: number; curator: `0x${string}`; vault: `0x${string}` }
    | { kind: "limits"; strategyId: number; unlockTime: number | null }
    | {
        kind: "rebalance";
        strategyId: number;
        vault: `0x${string}`;
        tickLower: number;
        tickUpper: number;
        liquidity: bigint;
      }
    | {
        kind: "deposit";
        vault: `0x${string}`;
        sender: `0x${string}`;
        recipient: `0x${string}`;
        amount0: bigint;
        amount1: bigint;
        shares: bigint;
      }
    | {
        kind: "withdraw";
        vault: `0x${string}`;
        sender: `0x${string}`;
        recipient: `0x${string}`;
        shares: bigint;
        amount0: bigint;
        amount1: bigint;
        fee0: bigint;
        fee1: bigint;
      }
    | { kind: "fees"; vault: `0x${string}`; recipient: `0x${string}`; amount0: bigint; amount1: bigint }
    | {
        kind: "ranking";
        strategyId: number | null;
        score: bigint;
        caller?: `0x${string}`;
        vault?: `0x${string}`;
      }
    | {
        kind: "loss";
        strategyId: number;
        vault: `0x${string}`;
        costMicroBps: bigint;
        bucketAfterMicroBps: bigint;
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

export interface ActivityLogsData {
  logs: ActivityLog[];
  fromBlock: bigint;
  toBlock: bigint;
  totalWindows: number;
  failedWindows: number;
  addressCount: number;
}

export interface UseActivityLogsResult {
  logs: ActivityLog[];
  pageLogs: ActivityLog[];
  filter: ActivityFilter;
  setFilter: (filter: ActivityFilter) => void;
  page: number;
  pageCount: number;
  setPage: (page: number) => void;
  total: number;
  allCount: number;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isPartial: boolean;
  failedWindows: number;
  totalWindows: number;
  fromBlock: bigint;
  toBlock: bigint;
  addressCount: number;
  ready: boolean;
  error?: string;
  refetch: () => void;
}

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
  if (big > MAX_SAFE) return Number.MAX_SAFE_INTEGER;
  if (big < MIN_SAFE) return Number.MIN_SAFE_INTEGER;
  return Number(big);
}

function decode(log: ChainLog, abi: Abi): { eventName: string; args: Record<string, unknown> } | null {
  try {
    const decoded = decodeEventLog({ abi, data: log.data, topics: log.topics, strict: false });
    if (!decoded.eventName) return null;
    return {
      eventName: decoded.eventName,
      args: (decoded.args ?? {}) as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}

function normalize(log: ChainLog, timestamps: Map<bigint, number>): ActivityLog | null {
  const abi = ABI_BY_ADDRESS.get(log.address.toLowerCase());
  if (!abi) return null;
  const decoded = decode(log, abi);
  if (!decoded) return null;

  const eventName = decoded.eventName;
  const label = EVENT_LABELS[eventName];
  if (!label) return null;
  const args = decoded.args;
  const blockNumber = log.blockNumber ?? 0n;
  const base: ActivityBase = {
    id: `${log.transactionHash ?? ZERO_HASH}-${log.logIndex ?? 0}`,
    eventName,
    label,
    address: log.address,
    blockNumber,
    timestamp: timestamps.get(blockNumber) ?? 0,
    txHash: log.transactionHash ?? ZERO_HASH,
    logIndex: log.logIndex ?? 0,
  };

  switch (eventName) {
    case "StrategyRegistered":
      return {
        ...base,
        kind: "registration",
        strategyId: asNumber(args.id),
        curator: asAddress(args.curator),
      };
    case "VaultCreated":
      return {
        ...base,
        kind: "vault",
        strategyId: asNumber(args.strategyId),
        curator: asAddress(args.curator),
        vault: asAddress(args.vault),
      };
    case "EnvelopeTightened":
      return { ...base, kind: "limits", strategyId: asNumber(args.id), unlockTime: null };
    case "EnvelopeLooseningQueued":
      return { ...base, kind: "limits", strategyId: asNumber(args.id), unlockTime: asNumber(args.unlockTime) };
    case "EnvelopeLooseningApplied":
      return { ...base, kind: "limits", strategyId: asNumber(args.id), unlockTime: null };
    case "Rebalance":
      return {
        ...base,
        kind: "rebalance",
        strategyId: asNumber(args.strategyId),
        vault: log.address,
        tickLower: asNumber(args.tickLower),
        tickUpper: asNumber(args.tickUpper),
        liquidity: asBigInt(args.liquidity),
      };
    case "Deposit":
      return {
        ...base,
        kind: "deposit",
        vault: log.address,
        sender: asAddress(args.sender),
        recipient: asAddress(args.recipient),
        amount0: asBigInt(args.amount0),
        amount1: asBigInt(args.amount1),
        shares: asBigInt(args.shares),
      };
    case "Withdraw":
      return {
        ...base,
        kind: "withdraw",
        vault: log.address,
        sender: asAddress(args.sender),
        recipient: asAddress(args.recipient),
        shares: asBigInt(args.shares),
        amount0: asBigInt(args.amount0),
        amount1: asBigInt(args.amount1),
        fee0: asBigInt(args.fee0),
        fee1: asBigInt(args.fee1),
      };
    case "FeesClaimed":
      return {
        ...base,
        kind: "fees",
        vault: log.address,
        recipient: asAddress(args.recipient),
        amount0: asBigInt(args.amount0),
        amount1: asBigInt(args.amount1),
      };
    case "AlphaPoked":
      return {
        ...base,
        kind: "ranking",
        strategyId: null,
        score: asBigInt(args.cumulativeAlpha),
        caller: asAddress(args.caller),
        vault: log.address,
      };
    case "AlphaCheckpointed":
      return {
        ...base,
        kind: "ranking",
        strategyId: asNumber(args.id),
        score: asBigInt(args.cumulativeAlpha),
      };
    case "LossBucketUpdated":
      return {
        ...base,
        kind: "loss",
        strategyId: asNumber(args.strategyId),
        vault: log.address,
        costMicroBps: asBigInt(args.costMicroBps),
        bucketAfterMicroBps: asBigInt(args.bucketAfterMicroBps),
      };
    case "Migrated":
      return {
        ...base,
        kind: "migration",
        lp: asAddress(args.lp),
        fromVault: asAddress(args.fromVault),
        toVault: asAddress(args.toVault),
        shares: asBigInt(args.shares),
        amount0: asBigInt(args.amount0),
        amount1: asBigInt(args.amount1),
      };
    default:
      return null;
  }
}

async function readTimestamps(client: PublicClient, logs: ChainLog[]): Promise<Map<bigint, number>> {
  const blockNumbers = [
    ...new Set(logs.map((log) => log.blockNumber).filter((value): value is bigint => value !== null)),
  ];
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

function blockWindows(from: bigint, to: bigint): { from: bigint; to: bigint }[] {
  const windows: { from: bigint; to: bigint }[] = [];
  for (let start = from; start <= to; start += MAX_LOG_BLOCKS + 1n) {
    const end = start + MAX_LOG_BLOCKS > to ? to : start + MAX_LOG_BLOCKS;
    windows.push({ from: start, to: end });
  }
  return windows;
}

async function fetchActivity(client: PublicClient): Promise<ActivityLogsData> {
  const latest = await client.getBlockNumber();
  const registryStart = deploymentBlock("strategyRegistry");
  const activityStart = deploymentBlock("activityStart");
  const deploymentStart = registryStart > activityStart ? registryStart : activityStart;
  const from = deploymentStart > latest ? latest : deploymentStart;
  const windows = blockWindows(from, latest);
  const chainLogs: ChainLog[] = [];
  let failedWindows = 0;

  for (let index = 0; index < windows.length; index += WINDOW_BATCH) {
    const group = windows.slice(index, index + WINDOW_BATCH);
    const batches = await Promise.all(
      group.map((window) =>
        client
          .getLogs({ address: SOURCE_ADDRESSES, fromBlock: window.from, toBlock: window.to })
          .catch(() => null),
      ),
    );
    batches.forEach((batch) => {
      if (batch) chainLogs.push(...batch);
      else failedWindows += 1;
    });
  }

  const timestamps = await readTimestamps(client, chainLogs);
  const unique = new Map<string, ActivityLog>();
  chainLogs.forEach((log) => {
    const record = normalize(log, timestamps);
    if (record) unique.set(record.id, record);
  });

  const logs = [...unique.values()].sort((left, right) => {
    if (left.blockNumber === right.blockNumber) return right.logIndex - left.logIndex;
    return left.blockNumber > right.blockNumber ? -1 : 1;
  });

  return {
    logs,
    fromBlock: from,
    toBlock: latest,
    totalWindows: windows.length,
    failedWindows,
    addressCount: SOURCE_ADDRESSES.length,
  };
}

export function useActivityLogs(): UseActivityLogsResult {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const [filter, setFilterState] = useState<ActivityFilter>("all");
  const [page, setPage] = useState(1);
  const query = useQuery<ActivityLogsData>({
    queryKey: ["rudder", "activity-logs", CHAIN_ID],
    enabled: Boolean(client),
    queryFn: async () => {
      if (!client) throw new Error("Chain client unavailable");
      return fetchActivity(client);
    },
  });

  const data = query.data;
  const logs = useMemo(() => {
    const source = data?.logs ?? [];
    return filter === "all" ? source : source.filter((log) => log.kind === filter);
  }, [data, filter]);
  const pageCount = Math.max(1, Math.ceil(logs.length / ACTIVITY_PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), pageCount);
  const pageLogs = logs.slice((currentPage - 1) * ACTIVITY_PAGE_SIZE, currentPage * ACTIVITY_PAGE_SIZE);
  const error = query.error instanceof Error ? query.error.message : undefined;

  return {
    logs,
    pageLogs,
    filter,
    setFilter: (next) => {
      setFilterState(next);
      setPage(1);
    },
    page: currentPage,
    pageCount,
    setPage,
    total: logs.length,
    allCount: data?.logs.length ?? 0,
    isLoading: Boolean(client) && query.isLoading,
    isFetching: Boolean(client) && query.isFetching,
    isError: !client || query.isError,
    isPartial: Boolean(data && data.failedWindows > 0),
    failedWindows: data?.failedWindows ?? 0,
    totalWindows: data?.totalWindows ?? 0,
    fromBlock: data?.fromBlock ?? 0n,
    toBlock: data?.toBlock ?? 0n,
    addressCount: data?.addressCount ?? SOURCE_ADDRESSES.length,
    ready: Boolean(client),
    ...(error ? { error } : {}),
    refetch: () => {
      void query.refetch();
    },
  };
}

export default useActivityLogs;
