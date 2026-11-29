import type { Abi } from "viem";
import type { ContractName } from "@/lib/errors";

export type ContractCallName = ContractName | "TestERC20";

export interface ContractCall {
  contract: ContractCallName;
  address: `0x${string}`;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
}

export interface PoolKey {
  currency0: `0x${string}`;
  currency1: `0x${string}`;
  fee: number;
  tickSpacing: number;
  hooks: `0x${string}`;
}

export type PoolKeyTuple = readonly [
  `0x${string}`,
  `0x${string}`,
  number,
  number,
  `0x${string}`,
];

export function poolKeyTuple(key: PoolKey): PoolKeyTuple {
  return [key.currency0, key.currency1, key.fee, key.tickSpacing, key.hooks];
}
