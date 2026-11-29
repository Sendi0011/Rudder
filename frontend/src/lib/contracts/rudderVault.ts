import type { PublicClient } from "viem";
import { RudderVaultAbi } from "@/abis/RudderVault";
import type { ContractCall, PoolKey } from "@/lib/contracts/types";
import { strategyRegistryReads } from "@/lib/contracts/strategyRegistry";
import type { Envelope } from "@/lib/types";

type Vault = `0x${string}`;
type AmountPair = { amount0: bigint; amount1: bigint };

export function rudderVaultContract(vault: Vault) {
  return {
    name: "RudderVault",
    address: vault,
    abi: RudderVaultAbi,
  } as const;
}

export const rudderVaultReads = {
  async curator(client: PublicClient, vault: Vault): Promise<Vault> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "curator" });
  },
  async feeRecipient(client: PublicClient, vault: Vault): Promise<Vault> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "feeRecipient" });
  },
  async feeCapBps(client: PublicClient, vault: Vault): Promise<number> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "feeCapBps" });
  },
  async tickLower(client: PublicClient, vault: Vault): Promise<number> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "tickLower" });
  },
  async tickUpper(client: PublicClient, vault: Vault): Promise<number> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "tickUpper" });
  },
  async positionLiquidity(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "positionLiquidity",
    });
  },
  async rangeSet(client: PublicClient, vault: Vault): Promise<boolean> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "rangeSet" });
  },
  async lastRebalanceTimestamp(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "lastRebalanceTimestamp",
    });
  },
  async lossBucket(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "lossBucket" });
  },
  async lastBucketUpdate(client: PublicClient, vault: Vault): Promise<number> {
    return client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "lastBucketUpdate",
    });
  },
  async pendingFees0(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "pendingFees0" });
  },
  async pendingFees1(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "pendingFees1" });
  },
  async totalSupply(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({ address: vault, abi: RudderVaultAbi, functionName: "totalSupply" });
  },
  async balanceOf(client: PublicClient, vault: Vault, account: Vault): Promise<bigint> {
    return client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "balanceOf",
      args: [account],
    });
  },
  async holdBasket(client: PublicClient, vault: Vault, account: Vault): Promise<AmountPair> {
    const [amount0, amount1] = await client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "holdBasket",
      args: [account],
    });
    return { amount0, amount1 };
  },
  async totalHold(client: PublicClient, vault: Vault): Promise<AmountPair> {
    const [amount0, amount1] = await client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "totalHold",
    });
    return { amount0, amount1 };
  },
  async baseNavPerShare(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "baseNavPerShare",
    });
  },
  async baseHoldValuePerShare(client: PublicClient, vault: Vault): Promise<bigint> {
    return client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "baseHoldValuePerShare",
    });
  },
  async lastEnvelope(client: PublicClient, vault: Vault): Promise<Envelope> {
    const strategyId = await client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "strategyId",
    });
    return strategyRegistryReads.getEnvelope(client, strategyId);
  },
  async poolKey(client: PublicClient, vault: Vault): Promise<PoolKey> {
    const [currency0, currency1, fee, tickSpacing, hooks] = await client.readContract({
      address: vault,
      abi: RudderVaultAbi,
      functionName: "poolKey",
    });
    return { currency0, currency1, fee, tickSpacing, hooks };
  },
};

export const rudderVaultCalls = {
  deposit(vault: Vault, amount0: bigint, amount1: bigint, recipient: Vault): ContractCall {
    return {
      contract: "RudderVault",
      address: vault,
      abi: RudderVaultAbi,
      functionName: "deposit",
      args: [amount0, amount1, recipient],
    };
  },
  withdraw(vault: Vault, shares: bigint, recipient: Vault): ContractCall {
    return {
      contract: "RudderVault",
      address: vault,
      abi: RudderVaultAbi,
      functionName: "withdraw",
      args: [shares, recipient],
    };
  },
  claimFees(vault: Vault): ContractCall {
    return {
      contract: "RudderVault",
      address: vault,
      abi: RudderVaultAbi,
      functionName: "claimFees",
    };
  },
  rebalance(vault: Vault, lower: number, upper: number): ContractCall {
    return {
      contract: "RudderVault",
      address: vault,
      abi: RudderVaultAbi,
      functionName: "rebalance",
      args: [lower, upper],
    };
  },
  pokeAlpha(vault: Vault): ContractCall {
    return {
      contract: "RudderVault",
      address: vault,
      abi: RudderVaultAbi,
      functionName: "pokeAlpha",
    };
  },
  approve(vault: Vault, spender: Vault, amount: bigint): ContractCall {
    return {
      contract: "RudderVault",
      address: vault,
      abi: RudderVaultAbi,
      functionName: "approve",
      args: [spender, amount],
    };
  },
};
