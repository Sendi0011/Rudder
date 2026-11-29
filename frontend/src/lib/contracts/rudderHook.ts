import type { PublicClient } from "viem";
import { RudderHookAbi } from "@/abis/RudderHook";
import { addresses } from "@/lib/chain";
import type { ContractCall, PoolKey } from "@/lib/contracts/types";

export const rudderHookContract = {
  name: "RudderHook",
  address: addresses.hook,
  abi: RudderHookAbi,
} as const;

export const rudderHookReads = {
  async paused(client: PublicClient): Promise<boolean> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "paused",
    });
  },
  async owner(client: PublicClient): Promise<`0x${string}`> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "owner",
    });
  },
  async vaultFactory(client: PublicClient): Promise<`0x${string}`> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "vaultFactory",
    });
  },
  async isOracleReady(client: PublicClient, key: PoolKey): Promise<boolean> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "isOracleReady",
      args: [key],
    });
  },
  async observationCount(client: PublicClient, key: PoolKey): Promise<bigint> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "observationCount",
      args: [key],
    });
  },
  async getLastObservation(
    client: PublicClient,
    key: PoolKey,
  ): Promise<{ ts: number; tickCumulative: bigint }> {
    const [ts, tickCumulative] = await client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "getLastObservation",
      args: [key],
    });
    return { ts, tickCumulative };
  },
  async consult(client: PublicClient, key: PoolKey, secondsAgo: number): Promise<bigint> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "consult",
      args: [key, secondsAgo],
    });
  },
  async maxObservationAge(client: PublicClient): Promise<bigint> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "MAX_OBSERVATION_AGE",
    });
  },
  async capacity(client: PublicClient): Promise<number> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "CAPACITY",
    });
  },
  async twapWindow(client: PublicClient): Promise<number> {
    return client.readContract({
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "TWAP_WINDOW",
    });
  },
};

export const rudderHookCalls = {
  setPaused(paused: boolean): ContractCall {
    return {
      contract: "RudderHook",
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "setPaused",
      args: [paused],
    };
  },
  setVaultFactory(factory: `0x${string}`): ContractCall {
    return {
      contract: "RudderHook",
      address: rudderHookContract.address,
      abi: rudderHookContract.abi,
      functionName: "setVaultFactory",
      args: [factory],
    };
  },
};
