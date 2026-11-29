"use client";

import Link from "next/link";
import { useState } from "react";
import CorridorChart from "@/components/CorridorChart";
import LimitsTable, { type LimitUsage } from "@/components/LimitsTable";
import { ChainStatus, ErrorPanel } from "@/components/StatePanels";
import VaultActionsDrawer from "@/components/VaultActionsDrawer";
import { explorerTx, shortAddress } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import { rudderVaultCalls } from "@/lib/contracts";
import { formatCount, formatSigned, formatToken, PLACEHOLDER } from "@/lib/format";
import { useNetworkGuard } from "@/lib/network";
import { useTransactionFlow } from "@/lib/transactions";
import type { Curator } from "@/lib/types";
import { useVaultDetails } from "@/lib/vaultData";
import { useVaultHistory, type VaultHistoryRecord } from "@/lib/vaultHistory";
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  Skeleton,
  Stat,
  Table,
  TxStatus,
  type TableColumn,
} from "@/ui";

type DrawerTab = "deposit" | "withdraw" | "migrate";
type RebalanceRecord = Extract<VaultHistoryRecord, { kind: "rebalance" }>;

const historyColumns: TableColumn[] = [
  { key: "time", label: "When" },
  { key: "event", label: "Activity" },
  { key: "detail", label: "Decoded values" },
  { key: "block", label: "Block", align: "right" },
  { key: "tx", label: "Transaction" },
];

const kindLabels: Record<VaultHistoryRecord["kind"], string> = {
  deposit: "Deposit",
  withdraw: "Withdrawal",
  fees: "Fees claimed",
  rebalance: "Range moved",
  ranking: "Ranking update",
  migration: "Position moved",
};

function timestampLabel(timestamp: number): string {
  if (!timestamp) return PLACEHOLDER;
  const date = new Date(timestamp * 1000);
  if (Number.isNaN(date.getTime())) return PLACEHOLDER;
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function describeRecord(record: VaultHistoryRecord): string {
  if (record.kind === "deposit") {
    return `${shortAddress(record.sender)} → ${shortAddress(record.recipient)} · A ${formatToken(record.amount0, 18, 6)} · B ${formatToken(record.amount1, 18, 6)} · shares ${formatToken(record.shares, 18, 6)}`;
  }
  if (record.kind === "withdraw") {
    return `${shortAddress(record.recipient)} · shares ${formatToken(record.shares, 18, 6)} · A ${formatToken(record.amount0, 18, 6)} · B ${formatToken(record.amount1, 18, 6)} · fee A ${formatToken(record.fee0, 18, 6)} · fee B ${formatToken(record.fee1, 18, 6)}`;
  }
  if (record.kind === "fees") {
    return `${shortAddress(record.recipient)} · A ${formatToken(record.amount0, 18, 6)} · B ${formatToken(record.amount1, 18, 6)}`;
  }
  if (record.kind === "rebalance") {
    return `Range ${record.tickLower} to ${record.tickUpper} · ${formatCount(record.tickUpper - record.tickLower)} ticks · liquidity ${formatCount(record.liquidity)}`;
  }
  if (record.kind === "ranking") {
    return `${shortAddress(record.caller)} · score ${formatCount(record.score)}`;
  }
  return `${shortAddress(record.fromVault)} → ${shortAddress(record.toVault)} · shares ${formatToken(record.shares, 18, 6)} · A ${formatToken(record.amount0, 18, 6)} · B ${formatToken(record.amount1, 18, 6)}`;
}

function renderHistoryCell(record: VaultHistoryRecord, key: string) {
  if (key === "time") return <span className="ui-numeric whitespace-nowrap">{timestampLabel(record.timestamp)}</span>;
  if (key === "event") {
    return (
      <Badge tone={record.kind === "withdraw" || record.kind === "migration" ? "neutral" : "positive"}>
        {kindLabels[record.kind]}
      </Badge>
    );
  }
  if (key === "detail") return <span className="ui-numeric">{describeRecord(record)}</span>;
  if (key === "block") return <span>{formatCount(record.blockNumber)}</span>;
  return (
    <a className="text-ink underline" href={explorerTx(record.txHash)} target="_blank" rel="noreferrer">
      {shortAddress(record.txHash)}
    </a>
  );
}

export default function VaultDetail({ id }: { id: number }) {
  const { data, isError: chainError, refetch: refetchChain } = useChainData();
  const curator = data.curators.find((entry) => entry.id === id);
  const details = useVaultDetails(curator?.vault);
  const history = useVaultHistory(curator?.vault);
  const guard = useNetworkGuard();
  const rankingFlow = useTransactionFlow();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("deposit");

  const rankingBusy =
    rankingFlow.phase === "simulating" ||
    rankingFlow.phase === "signing" ||
    rankingFlow.phase === "pending";
  const blocker = !guard.isConnected
    ? "Connect a wallet from the header to update the ranking."
    : guard.wrongChain
      ? (guard.message ?? "Switch to the supported network to continue.")
      : undefined;

  if (!curator) {
    return (
      <EmptyState
        title="Vault not found"
        description="This vault is not in the published list. Choose another vault to inspect."
        action={
          <Link className="button-secondary" href="/vaults/">
            Back to vaults
          </Link>
        }
      />
    );
  }

  function openDrawer(tab: DrawerTab): void {
    setDrawerTab(tab);
    setDrawerOpen(true);
  }

  async function updateRanking(): Promise<void> {
    if (blocker || !curator) return;
    const updated = await rankingFlow.run(rudderVaultCalls.pokeAlpha(curator.vault), {
      successMessage: "Ranking updated.",
    });
    if (updated) {
      await refetchChain();
      await history.refetch();
    }
  }

  const rebalances = history.records
    .filter((record): record is RebalanceRecord => record.kind === "rebalance")
    .sort((left, right) => (left.blockNumber < right.blockNumber ? -1 : left.blockNumber > right.blockNumber ? 1 : 0));
  const last = rebalances.at(-1);
  const previous = rebalances.at(-2);
  const lastCenter = last ? (last.tickLower + last.tickUpper) / 2 : null;
  const previousCenter = previous ? (previous.tickLower + previous.tickUpper) / 2 : null;
  const twapTick = details.data?.twapTick ?? data.twap[0]?.tick ?? null;
  const usage: LimitUsage = {
    width: last ? last.tickUpper - last.tickLower : null,
    centerShift: lastCenter !== null && previousCenter !== null ? Math.abs(lastCenter - previousCenter) : null,
    intervalSeconds: last && previous ? last.timestamp - previous.timestamp : null,
    twapDistance: twapTick !== null && lastCenter !== null ? Math.abs(Math.round(lastCenter) - twapTick) : null,
    priceImpact: null,
    navLoss: null,
    dailyBucketMicroBps: details.data?.lossBucket ?? null,
  };

  const nav = details.data?.baseNavPerShare;
  const holdValue = details.data?.baseHoldValuePerShare;
  const deltaBps =
    nav !== undefined && holdValue !== undefined && holdValue > 0n
      ? Number(((nav - holdValue) * 10_000n) / holdValue)
      : null;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm text-slate">Vault {curator.id}</p>
          <p className="mt-2 text-sm text-slate">
            Curator <span className="whitespace-nowrap">{shortAddress(curator.curator)}</span> · vault{" "}
            <span className="whitespace-nowrap">{shortAddress(curator.vault)}</span> · range {curator.tickLower} to{" "}
            {curator.tickUpper}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => openDrawer("deposit")}>Deposit</Button>
          <Button variant="secondary" onClick={() => openDrawer("withdraw")}>
            Withdraw
          </Button>
          <Button variant="quiet" onClick={() => openDrawer("migrate")}>
            Move position
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate">
        <ChainStatus {...data} />
        <span>Activity source: {history.source === "live" ? "chain logs" : "recorded snapshot"}</span>
      </div>

      {(chainError || details.isError) ? (
        <div className="mt-6">
          <ErrorPanel
            message="A vault read failed. Retry to refresh the details."
            onRetry={() => {
              void refetchChain();
              void details.refetch();
            }}
          />
        </div>
      ) : null}

      {history.isError && history.error ? (
        <div className="mt-6">
          <Callout tone="warning" title="Live activity could not be read">
            <p>{history.error} Recorded rebalances are shown below.</p>
            <Button variant="secondary" size="sm" onClick={() => void history.refetch()}>
              Try again
            </Button>
          </Callout>
        </div>
      ) : null}

      <section className="mt-10" aria-labelledby="vault-stats-heading" aria-busy={details.isLoading}>
        <h2 id="vault-stats-heading" className="text-2xl">
          Position and ranking
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {details.isLoading ? (
            Array.from({ length: 4 }, (_, index) => <Skeleton key={index} height={72} />)
          ) : (
            <>
              <Stat label="Return vs holding" value={formatCount(curator.alpha)} footnote="Dimensionless score" />
              <Stat label="Versus hold value" value={formatSigned(deltaBps, "bps", 1)} footnote="Per share" />
              <Stat
                label="Hold basket · token A"
                value={formatToken(details.data?.totalHold0 ?? null, 18, 6)}
                footnote="Recorded in the vault"
              />
              <Stat
                label="Hold basket · token B"
                value={formatToken(details.data?.totalHold1 ?? null, 18, 6)}
                footnote="Recorded in the vault"
              />
            </>
          )}
        </div>
        <p className="mt-4 max-w-2xl text-sm text-slate">
          Net asset value per share is {formatCount(nav)}. Hold value per share is {formatCount(holdValue)}. Both are
          raw values; the score is not a profit figure.
        </p>
      </section>

      <div className="mt-10 border-y border-rule py-3">
        <CorridorChart data={data} curator={curator} />
      </div>

      <div className="mt-14">
        <LimitsTable envelope={curator.envelope} usage={usage} />
      </div>

      <section className="mt-14 border-t border-rule pt-8" aria-labelledby="ranking-action-heading">
        <h2 id="ranking-action-heading" className="text-2xl">
          Keep the ranking current
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate">
          Refresh this vault&apos;s score from its recorded observations. Your wallet signs the update.
        </p>
        {blocker ? (
          <div className="mt-4">
            <Callout tone="warning" title="Wallet check">
              <p>{blocker}</p>
              {guard.wrongChain ? (
                <Button variant="secondary" size="sm" onClick={guard.switchChain} disabled={guard.switching}>
                  Switch network
                </Button>
              ) : null}
            </Callout>
          </div>
        ) : null}
        <div className="mt-4">
          <Button onClick={() => void updateRanking()} disabled={Boolean(blocker) || rankingBusy} loading={rankingBusy}>
            Update ranking
          </Button>
        </div>
        {rankingFlow.phase !== "idle" ? (
          <div className="mt-4 max-w-lg">
            <TxStatus
              status={rankingFlow.phase}
              {...(rankingFlow.hash ? { hash: rankingFlow.hash } : {})}
              {...(rankingFlow.error ? { error: rankingFlow.error } : {})}
              {...(rankingFlow.explorerUrl ? { explorerUrl: rankingFlow.explorerUrl } : {})}
            />
          </div>
        ) : null}
      </section>

      <section className="mt-14 border-t border-rule pt-8" aria-labelledby="activity-heading" aria-busy={history.isLoading}>
        <h2 id="activity-heading" className="text-2xl">
          Vault activity
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate">
          Deposits, withdrawals, claimed fees, range moves and ranking updates decoded from chain logs.
        </p>
        {history.isLoading ? (
          <div className="mt-5" aria-busy="true">
            <Table
              caption="Loading decoded activity for this vault."
              columns={historyColumns}
              rows={[0, 1, 2]}
              rowKey={(row) => String(row)}
              renderCell={() => <Skeleton height={16} />}
            />
          </div>
        ) : history.records.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              title="No activity recorded yet"
              description="Deposits, withdrawals and range moves will appear here after they are written to the chain."
              action={<Button onClick={() => openDrawer("deposit")}>Deposit</Button>}
            />
          </div>
        ) : (
          <div className="mt-5">
            <Table
              caption="Decoded activity from this vault, newest first."
              columns={historyColumns}
              rows={history.records}
              renderCell={renderHistoryCell}
              rowKey={(record) => `${record.txHash}-${record.logIndex}-${record.kind}`}
            />
          </div>
        )}
      </section>

      <VaultActionsDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        curator={curator as Curator}
        initialTab={drawerTab}
      />
    </div>
  );
}
