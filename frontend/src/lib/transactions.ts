"use client";

import { useEffect, useState } from "react";
import { simulateContract, waitForTransactionReceipt } from "viem/actions";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { CHAIN_ID, explorerTx } from "@/lib/chain";
import type { ContractCall } from "@/lib/contracts/types";
import { decodeContractError } from "@/lib/errors";
import type { ContractName } from "@/lib/errors";

export type TransactionPhase =
  | "idle"
  | "simulating"
  | "signing"
  | "pending"
  | "confirmed"
  | "failed";

export interface TransactionRecord {
  address: `0x${string}`;
  chainId: number;
  contract: ContractCall["contract"];
  functionName: string;
  hash?: `0x${string}`;
  status: "confirmed" | "failed";
  timestamp: number;
  explorerUrl?: string;
  message?: string;
  error?: string;
}

const STORAGE_KEY = "rudder.tx.history";
const MAX_RECORDS = 50;

function loadHistory(): TransactionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is TransactionRecord => {
        if (typeof entry !== "object" || entry === null) return false;
        const record = entry as Partial<TransactionRecord>;
        return (
          typeof record.functionName === "string" &&
          (record.status === "confirmed" || record.status === "failed") &&
          typeof record.timestamp === "number"
        );
      })
      .slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

function saveHistory(records: readonly TransactionRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
  } catch {
    return;
  }
}

function errorData(error: unknown): `0x${string}` | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== "object" || current === null) return undefined;
    const candidate = (current as { data?: unknown }).data;
    if (typeof candidate === "string" && /^0x[0-9a-fA-F]*$/.test(candidate)) {
      return candidate as `0x${string}`;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const candidate = error as { shortMessage?: unknown; message?: unknown };
    if (typeof candidate.shortMessage === "string") return candidate.shortMessage;
    if (typeof candidate.message === "string") return candidate.message;
  }
  return "The transaction could not be completed.";
}

function failureReason(call: ContractCall, error: unknown): string {
  const data = errorData(error);
  if (data && call.contract !== "TestERC20") {
    return decodeContractError(call.contract as ContractName, data);
  }
  return errorMessage(error);
}

export function useTransactionFlow(): {
  phase: TransactionPhase;
  hash?: `0x${string}`;
  error?: string;
  explorerUrl?: string;
  history: TransactionRecord[];
  reset: () => void;
  run: (call: ContractCall, options?: { successMessage?: string }) => Promise<boolean>;
} {
  const [phase, setPhase] = useState<TransactionPhase>("idle");
  const [hash, setHash] = useState<`0x${string}` | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const [explorerUrl, setExplorerUrl] = useState<string | undefined>(undefined);
  const [history, setHistory] = useState<TransactionRecord[]>([]);
  const { address, chainId } = useAccount();
  const publicClient = usePublicClient({ chainId: CHAIN_ID });
  const { writeContractAsync } = useWriteContract();

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  function reset(): void {
    setPhase("idle");
    setHash(undefined);
    setError(undefined);
    setExplorerUrl(undefined);
  }

  function append(record: TransactionRecord): void {
    setHistory((current) => {
      const next = [record, ...current].slice(0, MAX_RECORDS);
      saveHistory(next);
      return next;
    });
  }

  async function run(
    call: ContractCall,
    options?: { successMessage?: string },
  ): Promise<boolean> {
    reset();
    if (!address) {
      setPhase("failed");
      setError("Connect a wallet before making a change.");
      return false;
    }
    if (chainId !== CHAIN_ID) {
      setPhase("failed");
      setError(`Switch to Unichain Sepolia (chain ${CHAIN_ID}) before making a change.`);
      return false;
    }
    if (!publicClient) {
      setPhase("failed");
      setError("The network client is unavailable. Try again.");
      return false;
    }

    let txHash: `0x${string}` | undefined;
    try {
      setPhase("simulating");
      await simulateContract(publicClient, {
        account: address,
        address: call.address,
        abi: call.abi,
        functionName: call.functionName,
        args: call.args,
        value: call.value,
      });
      setPhase("signing");
      txHash = await writeContractAsync({
        address: call.address,
        abi: call.abi,
        functionName: call.functionName,
        args: call.args,
        value: call.value,
        chainId: CHAIN_ID,
      });
      setHash(txHash);
      setExplorerUrl(explorerTx(txHash));
      setPhase("pending");
      const receipt = await waitForTransactionReceipt(publicClient, { hash: txHash });
      const explorer = explorerTx(txHash);
      if (receipt.status === "success") {
        setPhase("confirmed");
        append({
          address,
          chainId: CHAIN_ID,
          contract: call.contract,
          functionName: call.functionName,
          hash: txHash,
          status: "confirmed",
          timestamp: Date.now(),
          explorerUrl: explorer,
          ...(options?.successMessage ? { message: options.successMessage } : {}),
        });
        return true;
      }
      const reason = failureReason(call, new Error("The transaction was reverted on chain."));
      setError(reason);
      append({
        address,
        chainId: CHAIN_ID,
        contract: call.contract,
        functionName: call.functionName,
        hash: txHash,
        status: "failed",
        timestamp: Date.now(),
        explorerUrl: explorer,
        error: reason,
      });
      return false;
    } catch (error) {
      const reason = failureReason(call, error);
      setPhase("failed");
      setError(reason);
      append({
        address,
        chainId: CHAIN_ID,
        contract: call.contract,
        functionName: call.functionName,
        ...(txHash ? { hash: txHash, explorerUrl: explorerTx(txHash) } : {}),
        status: "failed",
        timestamp: Date.now(),
        error: reason,
      });
      return false;
    }
  }

  return {
    phase,
    ...(hash ? { hash } : {}),
    ...(error ? { error } : {}),
    ...(explorerUrl ? { explorerUrl } : {}),
    history,
    reset,
    run,
  };
}
