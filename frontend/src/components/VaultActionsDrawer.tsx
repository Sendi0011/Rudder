"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { parseUnits, zeroAddress } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { RudderVaultAbi } from "@/abis";
import { addresses, CHAIN_ID, shortAddress } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import {
  erc20Abi,
  erc20Calls,
  erc20Reads,
  rudderVaultCalls,
  vaultMigratorCalls,
} from "@/lib/contracts";
import { vaultMigratorContract } from "@/lib/contracts/vaultMigrator";
import { formatToken } from "@/lib/format";
import { useNetworkGuard } from "@/lib/network";
import { useTransactionFlow } from "@/lib/transactions";
import type { Curator } from "@/lib/types";
import { Button, Callout, Drawer, NumberInput, Select, Tabs, TxStatus } from "@/ui";

export interface VaultActionsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  curator: Curator;
  initialTab?: "deposit" | "withdraw" | "migrate";
}

interface ActionReads {
  decimals0: number;
  decimals1: number;
  balance0: bigint;
  balance1: bigint;
  allowance0: bigint;
  allowance1: bigint;
  shareBalance: bigint;
  shareAllowance: bigint;
}

interface FieldErrors {
  amount?: string;
  shares?: string;
}

function parseAmount(value: string, decimals: number): bigint | null {
  const trimmed = value.trim();
  if (!trimmed) return 0n;
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(trimmed)) return null;
  try {
    return parseUnits(trimmed, decimals);
  } catch {
    return null;
  }
}

export default function VaultActionsDrawer({
  open,
  onOpenChange,
  curator,
  initialTab = "deposit",
}: VaultActionsDrawerProps) {
  const { data } = useChainData();
  const { address } = useAccount();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const guard = useNetworkGuard();
  const flow = useTransactionFlow();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"deposit" | "withdraw" | "migrate">(initialTab);
  const [amount0, setAmount0] = useState("");
  const [amount1, setAmount1] = useState("");
  const [shares, setShares] = useState("");
  const [destination, setDestination] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [running, setRunning] = useState(false);

  const hasMigrator = vaultMigratorContract.address !== zeroAddress && Boolean(vaultMigratorContract.address);
  const owner = address ?? zeroAddress;
  const canRead = open && Boolean(client && address && guard.isConnected && !guard.wrongChain);
  const blocker = !guard.isConnected
    ? "Connect a wallet from the header to continue."
    : guard.wrongChain
      ? (guard.message ?? `Switch to Unichain Sepolia (chain ${CHAIN_ID}) to continue.`)
      : !client
        ? "The public network client is unavailable. Try again in a moment."
        : undefined;

  const reads = useQuery<ActionReads>({
    queryKey: ["rudder", "vault-action-reads", CHAIN_ID, curator.vault, owner],
    enabled: canRead,
    queryFn: async () => {
      if (!client || !address) throw new Error("Wallet or network client is unavailable");
      const [decimals0, decimals1, balance0, balance1, allowance0, allowance1, shareBalance, shareAllowance] =
        await Promise.all([
          client.readContract({ address: addresses.token0, abi: erc20Abi, functionName: "decimals" }),
          client.readContract({ address: addresses.token1, abi: erc20Abi, functionName: "decimals" }),
          erc20Reads.balanceOf(client, addresses.token0, address),
          erc20Reads.balanceOf(client, addresses.token1, address),
          erc20Reads.allowance(client, addresses.token0, address, curator.vault),
          erc20Reads.allowance(client, addresses.token1, address, curator.vault),
          client.readContract({
            address: curator.vault,
            abi: RudderVaultAbi,
            functionName: "balanceOf",
            args: [address],
          }),
          client.readContract({
            address: curator.vault,
            abi: RudderVaultAbi,
            functionName: "allowance",
            args: [address, vaultMigratorContract.address],
          }),
        ]);
      return {
        decimals0,
        decimals1,
        balance0,
        balance1,
        allowance0,
        allowance1,
        shareBalance,
        shareAllowance,
      };
    },
  });

  const amountA = parseAmount(amount0, reads.data?.decimals0 ?? 18);
  const amountB = parseAmount(amount1, reads.data?.decimals1 ?? 18);
  const shareAmount = parseAmount(shares, 18);
  const depositValid = amountA !== null && amountB !== null && (amountA > 0n || amountB > 0n);
  const withdrawValid = shareAmount !== null && shareAmount > 0n;
  const busy = running || flow.phase === "simulating" || flow.phase === "signing" || flow.phase === "pending";

  const destinations = useMemo(
    () => data.curators.filter((entry) => entry.vault.toLowerCase() !== curator.vault.toLowerCase()),
    [data.curators, curator.vault],
  );
  const destinationOptions = destinations.map((entry) => ({
    value: entry.vault,
    label: `Vault ${entry.id} · ${shortAddress(entry.vault)}`,
  }));
  const destinationCurator = destinations.find((entry) => entry.vault === destination);
  const shareBalance = reads.data?.shareBalance ?? 0n;
  const migrationAllowed = hasMigrator && Boolean(destinationCurator) && shareBalance > 0n;

  const depositPreview = useQuery({
    queryKey: ["rudder", "vault-action-preview", "deposit", CHAIN_ID, curator.vault, owner, String(amountA), String(amountB)],
    enabled: open && tab === "deposit" && !blocker && depositValid && !busy,
    queryFn: async () => {
      if (!client || !address || amountA === null || amountB === null) throw new Error("Preview is unavailable");
      const simulation = await client.simulateContract({
        account: address,
        address: curator.vault,
        abi: RudderVaultAbi,
        functionName: "deposit",
        args: [amountA, amountB, address],
      });
      return simulation.result as bigint;
    },
  });

  const withdrawPreview = useQuery({
    queryKey: ["rudder", "vault-action-preview", "withdraw", CHAIN_ID, curator.vault, owner, String(shareAmount)],
    enabled: open && tab === "withdraw" && !blocker && withdrawValid && !busy,
    queryFn: async () => {
      if (!client || !address || shareAmount === null) throw new Error("Preview is unavailable");
      const simulation = await client.simulateContract({
        account: address,
        address: curator.vault,
        abi: RudderVaultAbi,
        functionName: "withdraw",
        args: [shareAmount, address],
      });
      return { amount0: simulation.result[0], amount1: simulation.result[1] };
    },
  });

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setAmount0("");
    setAmount1("");
    setShares("");
    setDestination("");
    setErrors({});
    flow.reset();
  }, [open, initialTab]);

  async function refresh(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: ["rudder"] });
    await reads.refetch();
  }

  function invalidAmount(): boolean {
    if (amountA === null || amountB === null) {
      setErrors({ amount: "Enter a whole number or a decimal amount." });
      return true;
    }
    if (!depositValid) {
      setErrors({ amount: "Enter a nonzero amount in token A or token B." });
      return true;
    }
    if (reads.data && (amountA > reads.data.balance0 || amountB > reads.data.balance1)) {
      setErrors({ amount: "The amount is above the balance shown for this wallet." });
      return true;
    }
    return false;
  }

  async function submitDeposit(): Promise<void> {
    setErrors({});
    if (blocker || !client || !address || invalidAmount() || amountA === null || amountB === null) return;
    setRunning(true);
    try {
      if (amountA > 0n && (!reads.data || reads.data.allowance0 < amountA)) {
        const approved = await flow.run(
          erc20Calls.approve(addresses.token0, curator.vault, amountA),
          { successMessage: "Token A approval confirmed." },
        );
        if (!approved) return;
      }
      if (amountB > 0n && (!reads.data || reads.data.allowance1 < amountB)) {
        const approved = await flow.run(
          erc20Calls.approve(addresses.token1, curator.vault, amountB),
          { successMessage: "Token B approval confirmed." },
        );
        if (!approved) return;
      }
      const deposited = await flow.run(
        rudderVaultCalls.deposit(curator.vault, amountA, amountB, address),
        { successMessage: "Deposit confirmed." },
      );
      if (deposited) {
        setAmount0("");
        setAmount1("");
        await refresh();
      }
    } finally {
      setRunning(false);
    }
  }

  async function submitWithdraw(): Promise<void> {
    setErrors({});
    if (shareAmount === null || shareAmount <= 0n) {
      setErrors({ shares: "Enter a nonzero share amount." });
      return;
    }
    if (blocker || !client || !address) return;
    if (reads.data && shareAmount > reads.data.shareBalance) {
      setErrors({ shares: "The amount is above your share balance." });
      return;
    }
    setRunning(true);
    try {
      const withdrawn = await flow.run(
        rudderVaultCalls.withdraw(curator.vault, shareAmount, address),
        { successMessage: "Withdrawal confirmed." },
      );
      if (withdrawn) {
        setShares("");
        await refresh();
      }
    } finally {
      setRunning(false);
    }
  }

  async function approveMigration(): Promise<void> {
    if (blocker || !client || !address || !migrationAllowed) return;
    setRunning(true);
    try {
      const approved = await flow.run(
        rudderVaultCalls.approve(curator.vault, vaultMigratorContract.address, shareBalance),
        { successMessage: "Share approval confirmed." },
      );
      if (approved) await refresh();
    } finally {
      setRunning(false);
    }
  }

  async function submitMigration(): Promise<void> {
    if (blocker || !client || !address || !destinationCurator || !migrationAllowed) return;
    if (reads.data && reads.data.shareAllowance < shareBalance) {
      setErrors({ shares: "Approve your shares before moving the position." });
      return;
    }
    setRunning(true);
    try {
      const migrated = await flow.run(
        vaultMigratorCalls.migrate(curator.vault, destinationCurator.vault),
        { successMessage: "Position moved to the selected vault." },
      );
      if (migrated) {
        setDestination("");
        await refresh();
      }
    } finally {
      setRunning(false);
    }
  }

  const depositPanel = (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submitDeposit();
      }}
    >
      <div className="space-y-3">
        <NumberInput
          label="Token A amount"
          suffix="A"
          value={amount0}
          onValueChange={(value) => setAmount0(value)}
          hint={reads.data ? `Balance: ${formatToken(reads.data.balance0, reads.data.decimals0, 6)} A` : "Balance is loading."}
          error={errors.amount}
          placeholder="0.0"
          disabled={busy}
        />
        <NumberInput
          label="Token B amount"
          suffix="B"
          value={amount1}
          onValueChange={(value) => setAmount1(value)}
          hint={reads.data ? `Balance: ${formatToken(reads.data.balance1, reads.data.decimals1, 6)} B` : "Balance is loading."}
          placeholder="0.0"
          disabled={busy}
        />
      </div>
      {depositPreview.data !== undefined ? (
        <Callout tone="info" title="Deposit preview">
          <p>
            Shares to receive: <span className="ui-numeric">{formatToken(depositPreview.data, 18, 6)}</span>
          </p>
        </Callout>
      ) : null}
      {depositPreview.error ? (
        <Callout tone="warning" title="Preview unavailable">
          <p>Check the amounts and approvals, then try again.</p>
        </Callout>
      ) : null}
      {reads.isError ? (
        <Callout tone="warning" title="Balances could not be read">
          <p>Retry in a moment. Your wallet has not signed anything.</p>
        </Callout>
      ) : null}
      <Button type="submit" disabled={Boolean(blocker) || busy || !depositValid} loading={busy}>
        Deposit
      </Button>
    </form>
  );

  const withdrawPanel = (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submitWithdraw();
      }}
    >
      <NumberInput
        label="Shares to withdraw"
        value={shares}
        onValueChange={(value) => setShares(value)}
        hint={reads.data ? `Your shares: ${formatToken(reads.data.shareBalance, 18, 6)}` : "Share balance is loading."}
        error={errors.shares}
        placeholder="0.0"
        disabled={busy}
      />
      {withdrawPreview.data ? (
        <Callout tone="info" title="Withdrawal preview">
          <p>
            Token A out: <span className="ui-numeric">{formatToken(withdrawPreview.data.amount0, 18, 6)}</span>
          </p>
          <p>
            Token B out: <span className="ui-numeric">{formatToken(withdrawPreview.data.amount1, 18, 6)}</span>
          </p>
        </Callout>
      ) : null}
      {withdrawPreview.error ? (
        <Callout tone="warning" title="Preview unavailable">
          <p>Check the share amount, then try again.</p>
        </Callout>
      ) : null}
      <Button type="submit" disabled={Boolean(blocker) || busy || !withdrawValid} loading={busy}>
        Withdraw
      </Button>
    </form>
  );

  const migratePanel = (
    <div className="space-y-4">
      {!hasMigrator ? (
        <Callout tone="warning" title="Moving a position is unavailable">
          <p>This deployment has no destination service configured.</p>
        </Callout>
      ) : null}
      <Select
        label="Destination vault"
        options={destinationOptions}
        value={destination}
        onChange={(event) => setDestination(event.target.value)}
        hint="Your entire share balance in this vault moves to the selected vault."
        disabled={busy || !hasMigrator}
      />
      {destinationCurator ? (
        <p className="text-xs text-slate">
          Destination range: {destinationCurator.tickLower} to {destinationCurator.tickUpper}
        </p>
      ) : null}
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void approveMigration();
        }}
      >
        <p className="text-sm">Step 1 · Approve source shares</p>
        <Button type="submit" variant="secondary" disabled={!migrationAllowed || busy} loading={busy}>
          Approve shares
        </Button>
      </form>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submitMigration();
        }}
      >
        <p className="text-sm">Step 2 · Move the position</p>
        <Button type="submit" disabled={!migrationAllowed || busy} loading={busy}>
          Move position
        </Button>
        {errors.shares ? <p className="ui-field__error">{errors.shares}</p> : null}
      </form>
    </div>
  );

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Vault actions"
      description={`Vault ${curator.id} · ${shortAddress(curator.vault)}. Your wallet signs every transaction.`}
      footer={flow.phase === "idle" ? undefined : <TxStatus status={flow.phase} {...(flow.hash ? { hash: flow.hash } : {})} {...(flow.error ? { error: flow.error } : {})} {...(flow.explorerUrl ? { explorerUrl: flow.explorerUrl } : {})} />}
    >
      <div className="space-y-4">
        {blocker ? (
          <Callout tone="warning" title="Wallet check">
            <p>{blocker}</p>
            {guard.wrongChain ? (
              <Button variant="secondary" size="sm" onClick={guard.switchChain} disabled={guard.switching}>
                Switch network
              </Button>
            ) : null}
          </Callout>
        ) : null}
        <p className="text-xs text-slate">
          Published range: {curator.tickLower} to {curator.tickUpper}. Each approval uses the exact amount entered.
        </p>
        <Tabs
          value={tab}
          onChange={(value) => setTab(value as "deposit" | "withdraw" | "migrate")}
          panels={{
            deposit: depositPanel,
            withdraw: withdrawPanel,
            migrate: migratePanel,
          }}
          items={[
            { id: "deposit", label: "Deposit" },
            { id: "withdraw", label: "Withdraw" },
            { id: "migrate", label: "Move position" },
          ]}
        />
      </div>
    </Drawer>
  );
}
