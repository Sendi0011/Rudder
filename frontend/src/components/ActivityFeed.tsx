"use client";

import type { JSX } from "react";
import { ErrorPanel, useClock } from "@/components/StatePanels";
import {
  useActivityLogs,
  type ActivityFilter,
  type ActivityKind,
  type ActivityLog,
} from "@/lib/activityLogs";
import { explorerAddress, explorerTx, shortAddress } from "@/lib/chain";
import {
  formatBps,
  formatCount,
  formatSigned,
  formatToken,
  PLACEHOLDER,
  relativeAge,
} from "@/lib/format";
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  ExplorerLink,
  Select,
  Skeleton,
  Stat,
  Table,
  type BadgeTone,
  type TableColumn,
} from "@/ui";

const FILTER_OPTIONS: { value: ActivityFilter; label: string }[] = [
  { value: "all", label: "All activity" },
  { value: "registration", label: "Registrations" },
  { value: "vault", label: "Vaults" },
  { value: "limits", label: "Published limits" },
  { value: "rebalance", label: "Rebalances" },
  { value: "deposit", label: "Deposits" },
  { value: "withdraw", label: "Withdrawals" },
  { value: "fees", label: "Fees" },
  { value: "ranking", label: "Ranking updates" },
  { value: "loss", label: "Loss budget" },
  { value: "migration", label: "Migrations" },
];

const COLUMNS: TableColumn[] = [
  { key: "event", label: "Event" },
  { key: "details", label: "Details" },
  { key: "source", label: "Source" },
  { key: "block", label: "Block", align: "right" },
  { key: "age", label: "Age", align: "right" },
  { key: "tx", label: "Transaction" },
];

function badgeTone(kind: ActivityKind): BadgeTone {
  if (kind === "deposit" || kind === "fees" || kind === "registration" || kind === "vault") {
    return "positive";
  }
  if (kind === "loss") return "warning";
  return "neutral";
}

function describe(log: ActivityLog): string {
  switch (log.kind) {
    case "registration":
      return `Strategy ${formatCount(log.strategyId)} · curator ${shortAddress(log.curator)}`;
    case "vault":
      return `Vault ${shortAddress(log.vault)} · strategy ${formatCount(log.strategyId)}`;
    case "limits": {
      const strategy = `Strategy ${formatCount(log.strategyId)}`;
      if (log.unlockTime !== null && log.unlockTime > 0 && log.eventName === "EnvelopeLooseningQueued") {
        const unlockTime = log.unlockTime;
        const opens = new Date(unlockTime * 1000).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });
        return `${strategy} · opens ${opens}`;
      }
      return `${strategy} · published limits updated`;
    }
    case "rebalance":
      return `Strategy ${formatCount(log.strategyId)} · range ${formatSigned(log.tickLower, "ticks")} to ${formatSigned(log.tickUpper, "ticks")} · liquidity ${formatCount(log.liquidity)}`;
    case "deposit":
      return `${formatToken(log.amount0)} token 0 + ${formatToken(log.amount1)} token 1 · ${formatToken(log.shares)} shares`;
    case "withdraw":
      return `${formatToken(log.amount0)} token 0 + ${formatToken(log.amount1)} token 1 · ${formatToken(log.shares)} shares · fee ${formatToken(log.fee0)} / ${formatToken(log.fee1)}`;
    case "fees":
      return `Claimed ${formatToken(log.amount0)} token 0 + ${formatToken(log.amount1)} token 1`;
    case "ranking": {
      const score = `Score ${formatCount(log.score)}`;
      if (log.strategyId !== null) return `${score} · strategy ${formatCount(log.strategyId)}`;
      return `${score} · ${shortAddress(log.caller)}`;
    }
    case "loss":
      return `Cost ${formatBps(Number(log.costMicroBps) / 1_000_000)} · budget after ${formatBps(Number(log.bucketAfterMicroBps) / 1_000_000)}`;
    case "migration":
      return `${formatToken(log.shares)} shares · ${shortAddress(log.fromVault)} → ${shortAddress(log.toVault)}`;
  }
}

export default function ActivityFeed(): JSX.Element {
  const {
    pageLogs,
    filter,
    setFilter,
    page,
    pageCount,
    setPage,
    total,
    allCount,
    isLoading,
    isFetching,
    isError,
    isPartial,
    failedWindows,
    totalWindows,
    fromBlock,
    toBlock,
    addressCount,
    ready,
    error,
    refetch,
  } = useActivityLogs();
  const now = useClock(60_000);

  function retry() {
    refetch();
  }

  function renderCell(log: ActivityLog, key: string) {
    if (key === "event") return <Badge tone={badgeTone(log.kind)}>{log.label}</Badge>;
    if (key === "details") {
      return <span className="ui-numeric text-xs text-slate">{describe(log)}</span>;
    }
    if (key === "source") {
      return (
        <ExplorerLink href={explorerAddress(log.address)}>
          {shortAddress(log.address)}
        </ExplorerLink>
      );
    }
    if (key === "block") return <span className="ui-numeric">{formatCount(log.blockNumber)}</span>;
    if (key === "age") {
      return (
        <span className="ui-numeric text-slate">
          {log.timestamp > 0 && now > 0 ? relativeAge(log.timestamp, now) : PLACEHOLDER}
        </span>
      );
    }
    return (
      <ExplorerLink href={explorerTx(log.txHash)}>{shortAddress(log.txHash)}</ExplorerLink>
    );
  }

  const blocked = !ready || isError;
  const coverage = totalWindows > 0 ? `${formatCount(totalWindows - failedWindows)}/${formatCount(totalWindows)}` : PLACEHOLDER;
  const range = fromBlock > 0n ? `${formatCount(fromBlock)}–${formatCount(toBlock)}` : PLACEHOLDER;

  return (
    <section className="section" aria-labelledby="activity-heading">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h2 id="activity-heading">On-chain activity</h2>
          <p className="page-intro">
            Registered strategies, vaults, published limits, deposits, withdrawals, and ranking
            updates decoded from chain logs.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={retry}
          disabled={isLoading || isFetching}
          aria-busy={isFetching}
        >
          Refresh activity
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">
        <Select
          label="Event"
          options={FILTER_OPTIONS}
          value={filter}
          onChange={(event) => setFilter(event.target.value as ActivityFilter)}
        />
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Stat
            label="Events"
            value={ready ? formatCount(total) : PLACEHOLDER}
            footnote={`${formatCount(allCount)} decoded in range`}
          />
          <Stat label="Block range" value={range} footnote="Deployment block to latest" />
          <Stat
            label="Coverage"
            value={coverage}
            footnote={`Windows read · ${formatCount(addressCount)} sources`}
            tone={isPartial ? "warning" : "neutral"}
          />
        </div>
      </div>

      {blocked ? (
        <ErrorPanel
          message={
            error
              ? `The chain read failed (${error}). Retry in a moment.`
              : "Activity could not be read from the chain. Retry in a moment."
          }
          onRetry={retry}
        />
      ) : null}

      {!blocked && isPartial ? (
        <Callout tone="warning" title="Partial activity">
          <p>
            {formatCount(failedWindows)} of {formatCount(totalWindows)} block windows could not be
            read. Events from those windows are not shown.
          </p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={retry}>
            Retry missing windows
          </Button>
        </Callout>
      ) : null}

      {!blocked && isLoading ? (
        <div className="mt-6" aria-busy="true">
          <Table
            columns={COLUMNS}
            rows={[0, 1, 2, 3]}
            rowKey={(row) => String(row)}
            renderCell={() => <Skeleton height={16} />}
          />
        </div>
      ) : null}

      {!blocked && !isLoading && pageLogs.length === 0 ? (
        <EmptyState
          title="No activity to show"
          description={
            filter === "all"
              ? "No events have been recorded in this range yet. Refresh to check again."
              : "No matching events in this range. Try another event filter or refresh the feed."
          }
          action={
            filter === "all" ? (
              <Button variant="secondary" size="sm" onClick={retry}>
                Refresh activity
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setFilter("all")}>
                Show all activity
              </Button>
            )
          }
        />
      ) : null}

      {!blocked && !isLoading && pageLogs.length > 0 ? (
        <>
          <div className="mt-6">
            <Table
              caption="Reads begin at the deployment block and scan 1,000-block windows across the registry, factory, vault, and migration contracts. Failed windows are skipped and reported as partial."
              columns={COLUMNS}
              rows={pageLogs}
              renderCell={renderCell}
              rowKey={(log) => log.id}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="ui-numeric text-sm text-slate">
              Page {formatCount(page)} of {formatCount(pageCount)}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= pageCount}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
