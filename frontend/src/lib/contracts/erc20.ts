import type { PublicClient } from "viem";
import { TestERC20Abi } from "@/abis/TestERC20";
import type { ContractCall } from "@/lib/contracts/types";

export const erc20Abi = [
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "", type: "address" },
      { name: "", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "symbol",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
  },
] as const;

export const erc20Calls = {
  approve(
    token: `0x${string}`,
    spender: `0x${string}`,
    amount: bigint,
  ): ContractCall {
    return {
      contract: "TestERC20",
      address: token,
      abi: TestERC20Abi,
      functionName: "approve",
      args: [spender, amount],
    };
  },
};

export const erc20Reads = {
  async allowance(
    client: PublicClient,
    token: `0x${string}`,
    owner: `0x${string}`,
    spender: `0x${string}`,
  ): Promise<bigint> {
    return client.readContract({
      address: token,
      abi: erc20Abi,
      functionName: "allowance",
      args: [owner, spender],
    });
  },
  async balanceOf(
    client: PublicClient,
    token: `0x${string}`,
    account: `0x${string}`,
  ): Promise<bigint> {
    return client.readContract({
      address: token,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [account],
    });
  },
};
