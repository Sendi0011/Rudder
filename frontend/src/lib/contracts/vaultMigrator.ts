import { VaultMigratorAbi } from "@/abis/VaultMigrator";
import { migratorAddress } from "@/lib/chain";
import type { ContractCall } from "@/lib/contracts/types";
import { zeroAddress } from "viem";

export const vaultMigratorContract = {
  name: "VaultMigrator",
  address: migratorAddress || zeroAddress,
  abi: VaultMigratorAbi,
} as const;

export const vaultMigratorCalls = {
  migrate(fromVault: `0x${string}`, toVault: `0x${string}`): ContractCall {
    return {
      contract: "VaultMigrator",
      address: vaultMigratorContract.address,
      abi: vaultMigratorContract.abi,
      functionName: "migrate",
      args: [fromVault, toVault],
    };
  },
};
