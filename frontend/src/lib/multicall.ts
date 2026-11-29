import type { PublicClient } from "viem";
import type { ContractCall } from "@/lib/contracts/types";

type MulticallEntry = { result?: unknown; success?: boolean };

function toResults<T>(entries: readonly MulticallEntry[]): T[] {
  return entries.map((entry) => entry.result as T);
}

function readParameters(call: ContractCall) {
  return {
    address: call.address,
    abi: call.abi,
    functionName: call.functionName,
    args: call.args,
  };
}

export async function multicallReads<T = unknown[]>(
  client: PublicClient,
  calls: readonly ContractCall[],
): Promise<unknown[]> {
  if (calls.length === 0) return [];
  const contracts = calls.map((call) => ({
    address: call.address,
    abi: call.abi,
    functionName: call.functionName,
    args: call.args,
    value: call.value,
  }));
  try {
    const entries = await client.multicall({ contracts, allowFailure: true });
    return toResults<T>(entries);
  } catch {
    const entries: MulticallEntry[] = [];
    for (const call of calls) {
      try {
        entries.push({ result: (await client.readContract(readParameters(call))) as T });
      } catch {
        entries.push({ result: null, success: false });
      }
    }
    return toResults<T>(entries);
  }
}

export const batchContractReads = multicallReads;
