import type { PublicClient } from "viem";
import { VaultFactoryAbi } from "@/abis/VaultFactory";
import { addresses } from "@/lib/chain";
import type { ContractCall, PoolKey } from "@/lib/contracts/types";

export const vaultFactoryContract = {
  name: "VaultFactory",
  address: addresses.factory,
  abi: VaultFactoryAbi,
} as const;

export const vaultFactoryReads = {
  async protocolMaxFeeBps(client: PublicClient): Promise<number> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "PROTOCOL_MAX_FEE_BPS",
    });
  },
  async hook(client: PublicClient): Promise<`0x${string}`> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "hook",
    });
  },
  async registry(client: PublicClient): Promise<`0x${string}`> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "registry",
    });
  },
  async vaultsLength(client: PublicClient): Promise<bigint> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "vaultsLength",
    });
  },
  async vaults(client: PublicClient, index: bigint | number): Promise<`0x${string}`> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "vaults",
      args: [BigInt(index)],
    });
  },
  async isVault(client: PublicClient, address: `0x${string}`): Promise<boolean> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "isVault",
      args: [address],
    });
  },
  async vaultToStrategyId(client: PublicClient, address: `0x${string}`): Promise<bigint> {
    return client.readContract({
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "vaultToStrategyId",
      args: [address],
    });
  },
};

export const vaultFactoryCalls = {
  createVault(strategyId: bigint, poolKey: PoolKey, feeCapBps: number): ContractCall {
    return {
      contract: "VaultFactory",
      address: vaultFactoryContract.address,
      abi: vaultFactoryContract.abi,
      functionName: "createVault",
      args: [strategyId, poolKey, feeCapBps],
    };
  },
};
