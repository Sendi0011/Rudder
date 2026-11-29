"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address, PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import { RudderVaultAbi } from "@/abis/RudderVault";
import { CHAIN_ID, migratorAddress } from "@/lib/chain";
import { rudderVaultReads } from "@/lib/contracts";
import type { ChainSnapshot } from "@/lib/types";

export interface PositionAmounts {
  amount0: bigint;
  amount1: bigint;
}

export interface PositionView {
  id: number;
  curator: Address;
  vault: Address;
  shares: bigint;
  holdBasket: PositionAmounts | null;
  pendingFees0: bigint | null;
  pendingFees1: bigint | null;
  feeRecipient: Address | null;
  migratorAllowance: bigint | null;
  withdrawPreview: PositionAmounts | null;
  costBasis: bigint | null;
  currentValue: bigint | null;
  gainVsHolding: bigint | null;
  gainPercent: number | null;
}

async function optional<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

async function simulateWithdraw(
  client: PublicClient,
  vault: Address,
  account: Address,
  shares: bigint,
): Promise<PositionAmounts | null> {
  try {
    const { result } = await client.simulateContract({
      account,
      address: vault,
      abi: RudderVaultAbi,
      functionName: "withdraw",
      args: [shares, account],
    });
    return { amount0: result[0], amount1: result[1] };
  } catch {
    return null;
  }
}

async function simulateTwapSqrtPrice(
  client: PublicClient,
  vault: Address,
  account: Address,
): Promise<bigint | null> {
  try {
    const { result } = await client.simulateContract({
      account,
      address: vault,
      abi: RudderVaultAbi,
      functionName: "twapSqrtPrice",
    });
    return result > 0n ? result : null;
  } catch {
    return null;
  }
}

function valueInToken0(amounts: PositionAmounts, sqrtPriceX96: bigint): bigint {
  if (amounts.amount1 === 0n) return amounts.amount0;
  const q96 = 1n << 96n;
  return amounts.amount0 + (amounts.amount1 * q96 * q96) / (sqrtPriceX96 * sqrtPriceX96);
}

export function usePositionViews(
  curators: ChainSnapshot["curators"],
  account?: Address | null,
): {
  rows: PositionView[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<unknown>;
} {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const owner = account ?? "";
  const vaults = curators.map((entry) => entry.vault).join(",");
  const migrator = migratorAddress || null;

  const query = useQuery<PositionView[]>({
    queryKey: ["rudder", "position-views", CHAIN_ID, owner, vaults, migrator],
    enabled: Boolean(client && owner && curators.length > 0),
    queryFn: async () => {
      if (!client || !owner) throw new Error("Wallet or public client is unavailable");

      const balances = await Promise.all(
        curators.map((entry) => rudderVaultReads.balanceOf(client, entry.vault, owner)),
      );
      const held = curators
        .map((entry, index) => ({ entry, shares: balances[index] ?? 0n }))
        .filter((item) => item.shares > 0n);

      return Promise.all(
        held.map(async ({ entry, shares }): Promise<PositionView> => {
          const vault = entry.vault;
          const [holdBasket, pendingFees0, pendingFees1, feeRecipient, migratorAllowance] =
            await Promise.all([
              optional(rudderVaultReads.holdBasket(client, vault, owner)),
              optional(rudderVaultReads.pendingFees0(client, vault)),
              optional(rudderVaultReads.pendingFees1(client, vault)),
              optional(rudderVaultReads.feeRecipient(client, vault)),
              migrator
                ? optional(
                    client.readContract({
                      address: vault,
                      abi: RudderVaultAbi,
                      functionName: "allowance",
                      args: [owner, migrator],
                    }),
                  )
                : Promise.resolve(null),
            ]);

          const [withdrawPreview, sqrtPriceX96] = await Promise.all([
            simulateWithdraw(client, vault, owner, shares),
            simulateTwapSqrtPrice(client, vault, owner),
          ]);

          const costBasis =
            holdBasket && sqrtPriceX96 !== null ? valueInToken0(holdBasket, sqrtPriceX96) : null;
          const currentValue =
            withdrawPreview && sqrtPriceX96 !== null
              ? valueInToken0(withdrawPreview, sqrtPriceX96)
              : null;
          const gainVsHolding =
            costBasis !== null && currentValue !== null ? currentValue - costBasis : null;
          const gainPercent =
            gainVsHolding !== null && costBasis !== null && costBasis > 0n
              ? Number((gainVsHolding * 100_000n) / costBasis) / 100_000
              : null;

          return {
            id: entry.id,
            curator: entry.curator,
            vault,
            shares,
            holdBasket,
            pendingFees0,
            pendingFees1,
            feeRecipient,
            migratorAllowance,
            withdrawPreview,
            costBasis,
            currentValue,
            gainVsHolding,
            gainPercent,
          };
        }),
      );
    },
  });

  return {
    rows: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
