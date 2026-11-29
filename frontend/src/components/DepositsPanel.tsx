"use client";

import Link from "next/link";
import { useState } from "react";
import { useAccount } from "wagmi";
import VaultActionsDrawer from "@/components/VaultActionsDrawer";
import { ChainStatus, ErrorPanel } from "@/components/StatePanels";
import { migratorAddress, shortAddress } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import { formatCount, formatPercent, formatToken, PLACEHOLDER } from "@/lib/format";
import { useNetworkGuard } from "@/lib/network";
import { usePositionViews, type PositionView } from "@/lib/positionViews";
import type { Curator } from "@/lib/types";
import { Badge, Button, EmptyState, Skeleton, Stat, Table, type TableColumn } from "@/ui";

type DrawerTab = "deposit" | "withdraw" | "migrate";

interface DrawerRequest {
  curatorId: number;
  tab: DrawerTab;
}

const columns: TableColumn[] = [
  { key: "vault", label: "Vault" },
  { key: "shares", label: "Shares", align: "right" },
  { key: "basis", label: "Cost basis", align: "right" },
  { key: "value", label: "Current value", align: "right" },
  { key: "return", label: "Return vs holding", align: "right" },
  { key: "pending", label: "Pending actions" },
  { key: "actions", label: "Actions" },
];

function formatSignedToken(value: bigint | null): string {
  if (value === null) return PLACEHOLDER;
  const magnitude = formatToken(value < 0n ? -value : value);
  if (magnitude === PLACEHOLDER) return PLACEHOLDER;
  if (value > 0n) return `+${magnitude}`;
  if (value < 0n) return `-${magnitude}`;
  return magnitude;
}

function formatSignedPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return PLACEHOLDER;
  return `${value > 0 ? "+" : ""}${formatPercent(value)}`;
}

function pendingActions(row: PositionView, isFeeRecipient: boolean, hasMigrator: boolean): string[] {
  const labels: string[] = [];
  const hasFees = (row.pendingFees0 ?? 0n) > 0n || (row.pendingFees1 ?? 0n) > 0n;
  if (hasFees) {
    labels.push(isFeeRecipient ? "Fees ready to claim" : "Fees held for the recipient");
  }
  if (!hasMigrator) {
    labels.push("Migration address unavailable");
  } else if (row.migratorAllowance === null) {
    labels.push("Migration status unavailable");
  } else if (row.migratorAllowance >= row.shares) {
    labels.push("Migration approved");
  } else {
    labels.push("Approve migration");
  }
  return labels;
}

export default function DepositsPanel() {
  const { data, isError: chainError, refetch: refetchChain } = useChainData();
  const { address } = useAccount();
  const guard = useNetworkGuard();
  const { rows, isLoading, isError: readsError, refetch } = usePositionViews(data.curators, address);
  const [request, setRequest] = useState<DrawerRequest | null>(null);
  const hasMigrator = Boolean(migratorAddress);
  const canWrite = guard.isConnected && !guard.wrongChain;

  const selectedCurator: Curator | undefined = request
    ? data.curators.find((entry) => entry.id === request.curatorId)
    : undefined;

  const total = (select: (row: PositionView) => bigint | null): bigint | null =>
    rows.length > 0 && rows.every((row) => select(row) !== null)
      ? rows.reduce((sum, row) => sum + (select(row) ?? 0n), 0n)
      : null;

  const totalCost = total((row) => row.costBasis);
  const totalValue = total((row) => row.currentValue);
  const totalGain = total((row) => row.gainVsHolding);
  const totalGainPercent =
    totalCost !== null && totalGain !== null && totalCost > 0n
      ? Number((totalGain * 100_000n) / totalCost) / 100_000
      : null;

  function retry() {
    void refetchChain();
    void refetch();
  }

  function openDrawer(curatorId: number, tab: DrawerTab) {
    setRequest({ curatorId, tab });
  }

  function renderCell(row: PositionView, key: string) {
    if (key === "vault") {
      return (
        <div>
          <Link className="text-ink underline" href={`/vaults/${row.id}/`}>
            {`Vault ${row.id}`}
          </Link>
          <div className="ui-numeric mt-1 text-xs text-slate">{shortAddress(row.vault)}</div>
        </div>
      );
    }
    if (key === "shares") return <span className="ui-numeric">{formatToken(row.shares)}</span>;
    if (key === "basis") {
      return (
        <div>
          <div className="ui-numeric">
            {`${formatToken(row.holdBasket?.amount0)} / ${formatToken(row.holdBasket?.amount1)}`}
          </div>
          <div className="ui-numeric mt-1 text-xs text-slate">{`${formatToken(row.costBasis)} A`}</div>
        </div>
      );
    }
    if (key === "value") {
      return (
        <div>
          <div className="ui-numeric">{formatToken(row.currentValue)}</div>
          <div className="ui-numeric mt-1 text-xs text-slate">
            {`${formatToken(row.withdrawPreview?.amount0)} / ${formatToken(row.withdrawPreview?.amount1)}`}
          </div>
        </div>
      );
    }
    if (key === "return") {
      return (
        <div>
          <div className="ui-numeric">{formatSignedPercent(row.gainPercent)}</div>
          <div className="ui-numeric mt-1 text-xs text-slate">{`${formatSignedToken(row.gainVsHolding)} A`}</div>
        </div>
      );
    }
    if (key === "pending") {
      const isFeeRecipient = Boolean(
        address && row.feeRecipient && row.feeRecipient.toLowerCase() === address.toLowerCase(),
      );
      const labels = pendingActions(row, isFeeRecipient, hasMigrator);
      return (
        <div className="flex flex-wrap gap-2">
          {labels.map((label) => (
            <Badge key={label} tone={label === "Approve migration" ? "warning" : "neutral"}>
              {label}
            </Badge>
          ))}
        </div>
      );
    }
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!canWrite}
          onClick={() => openDrawer(row.id, "deposit")}
        >
          Deposit
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!canWrite || row.shares <= 0n}
          onClick={() => openDrawer(row.id, "withdraw")}
        >
          Withdraw
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!canWrite || !hasMigrator || row.migratorAllowance === null}
          onClick={() => openDrawer(row.id, "migrate")}
        >
          Migrate
        </Button>
      </div>
    );
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate">Wallet</p>
          <h2 className="mt-2 text-2xl">Your vault positions</h2>
        </div>
        <ChainStatus {...data} />
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat
          label="Vaults held"
          value={isLoading || !canWrite ? PLACEHOLDER : formatCount(rows.length)}
        />
        <Stat
          label="Current value"
          value={formatToken(totalValue)}
          footnote="Token A units at the on-chain price"
        />
        <Stat
          label="Return vs holding"
          value={formatSignedPercent(totalGainPercent)}
          footnote="Against what you deposited"
          tone={totalGain === null ? "neutral" : totalGain > 0n ? "positive" : totalGain < 0n ? "danger" : "neutral"}
        />
      </div>

      {chainError || readsError ? (
        <div className="mt-8">
          <ErrorPanel message="Position details could not be read. Retry to refresh." onRetry={retry} />
        </div>
      ) : null}

      {!guard.isConnected ? (
        <div className="mt-8">
          <EmptyState
            title="Connect a wallet from the header"
            description="Your shares, cost basis and return vs holding appear once a wallet is connected."
            action={
              <Link className="button-secondary" href="/vaults/">
                Inspect vaults
              </Link>
            }
          />
        </div>
      ) : null}

      {guard.wrongChain ? (
        <div className="mt-8 border-y border-rule py-6">
          <p className="text-sm">{guard.message}</p>
          <Button className="mt-4" variant="secondary" loading={guard.switching} onClick={guard.switchChain}>
            Switch network
          </Button>
        </div>
      ) : null}

      {isLoading && canWrite ? (
        <div className="mt-8" aria-busy="true">
          <Table
            columns={columns}
            rows={[0, 1, 2]}
            rowKey={(row) => String(row)}
            renderCell={() => <Skeleton height={16} />}
          />
        </div>
      ) : null}

      {!isLoading && canWrite && rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No deposits in this wallet."
            description="Deposit into a published vault and its shares, cost basis and return vs holding appear here."
            action={
              <Link className="button-secondary" href="/vaults/">
                Inspect vaults
              </Link>
            }
          />
        </div>
      ) : null}

      {!isLoading && canWrite && rows.length > 0 ? (
        <div className="mt-8">
          <Table
            caption="Cost basis is the token A / token B basket you deposited. Current value is a read-only withdrawal preview. Return vs holding uses the vault price."
            columns={columns}
            rows={rows}
            rowKey={(row) => String(row.id)}
            renderCell={renderCell}
          />
        </div>
      ) : null}

      <p className="mt-8 max-w-2xl text-sm text-slate">
        Vault order follows the protocol ranking of return vs holding. Each vault keeps its published
        limits; your own result does not change them.
      </p>

      {selectedCurator ? (
        <VaultActionsDrawer
          open={request !== null}
          onOpenChange={(open) => {
            if (!open) setRequest(null);
          }}
          curator={selectedCurator}
          initialTab={request?.tab ?? "deposit"}
        />
      ) : null}
    </section>
  );
}
