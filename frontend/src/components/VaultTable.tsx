"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChainStatus, ErrorPanel } from "@/components/StatePanels";
import { shortAddress } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import { formatBps, formatCount, PLACEHOLDER } from "@/lib/format";
import { useVaultSummaries, type VaultStatus, type VaultSummary } from "@/lib/vaultViews";
import { Badge, EmptyState, Skeleton, Table, type TableColumn } from "@/ui";

type SortKey = "id" | "score" | "feeCap" | "deposits";
type SortDir = "asc" | "desc";

interface SortState {
  key: SortKey;
  dir: SortDir;
}

const columns: TableColumn[] = [
  { key: "id", label: "Vault", sortable: true },
  { key: "score", label: "Return vs holding", align: "right", sortable: true },
  { key: "limits", label: "Limits" },
  { key: "feeCap", label: "Fee cap", align: "right", sortable: true },
  { key: "deposits", label: "Deposits", align: "right", sortable: true },
  { key: "status", label: "Status" },
  { key: "inspect", label: "Inspect" },
];

function sortValue(row: VaultSummary, key: SortKey): bigint | null {
  if (key === "id") return BigInt(row.id);
  if (key === "score") return row.score;
  if (key === "feeCap") return row.feeCapBps === null ? null : BigInt(row.feeCapBps);
  return row.deposits;
}

function StatusBadges({ statuses }: { statuses: readonly VaultStatus[] }) {
  if (statuses.length === 0) return <span className="text-slate">{PLACEHOLDER}</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {statuses.map((status) => (
        <Badge key={status} tone={status === "Oracle stale" ? "warning" : "neutral"}>
          {status}
        </Badge>
      ))}
    </div>
  );
}

export default function VaultTable() {
  const { data, isError: chainError, refetch: refetchChain } = useChainData();
  const { summaries, isLoading, isError: readsError, refetch } = useVaultSummaries(data.curators, data.oracle);
  const [sort, setSort] = useState<SortState>({ key: "score", dir: "desc" });

  const tied = summaries.length > 1 && summaries.every((row) => row.score === summaries[0]?.score);
  const sorted = useMemo(() => {
    return [...summaries].sort((left, right) => {
      const leftValue = sortValue(left, sort.key);
      const rightValue = sortValue(right, sort.key);
      if (leftValue === null && rightValue === null) return left.id - right.id;
      if (leftValue === null) return 1;
      if (rightValue === null) return -1;
      if (leftValue === rightValue) return left.id - right.id;
      const direction = sort.dir === "asc" ? 1 : -1;
      return (leftValue > rightValue ? 1 : -1) * direction;
    });
  }, [summaries, sort]);

  function handleSort(key: string) {
    const nextKey = key as SortKey;
    setSort((current) =>
      current.key === nextKey
        ? { key: nextKey, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key: nextKey, dir: nextKey === "id" ? "asc" : "desc" },
    );
  }

  function retry() {
    void refetchChain();
    void refetch();
  }

  function renderCell(row: VaultSummary, key: string) {
    if (key === "id") {
      return (
        <div>
          <div>{`Vault ${row.id}`}</div>
          <div className="ui-numeric text-xs text-slate">{shortAddress(row.vault)}</div>
        </div>
      );
    }
    if (key === "score") {
      return (
        <div>
          <div>{formatCount(row.score)}</div>
          {tied ? <div className="text-xs text-slate">tied</div> : null}
        </div>
      );
    }
    if (key === "limits") {
      return (
        <div>
          <div className="ui-numeric">{`±${formatCount(row.limits.maxCenterShift)} ticks`}</div>
          <div className="ui-numeric text-xs text-slate">{`${formatCount(row.limits.maxRangeWidth)} tick range`}</div>
        </div>
      );
    }
    if (key === "feeCap") {
      return (
        <div>
          <div>{formatBps(row.feeCapBps)}</div>
          <div className="ui-numeric text-xs text-slate">{`max ${formatBps(row.protocolMaxFeeBps)}`}</div>
        </div>
      );
    }
    if (key === "deposits") return formatCount(row.deposits);
    if (key === "status") return <StatusBadges statuses={row.statuses} />;
    return (
      <Link className="text-ink underline" href={`/vaults/${row.id}/`}>
        Inspect
      </Link>
    );
  }

  return (
    <div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <p className="page-intro">
          Each vault has a set of published limits. Compare return vs holding before you inspect the
          details; deposits never enter the ranking.
        </p>
        <Link className="text-sm text-slate underline" href="/docs/how-it-works/">
          How ranking works
        </Link>
      </div>

      <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate">
        <ChainStatus {...data} />
        <span>Vaults: {formatCount(summaries.length)}</span>
        {tied ? <span>All scores tied at zero</span> : null}
      </div>

      {chainError || readsError ? (
        <ErrorPanel message="A vault read failed. Retry to refresh the list." onRetry={retry} />
      ) : null}

      {isLoading ? (
        <div className="mt-6" aria-busy="true">
          <Table
            columns={columns}
            rows={[0, 1, 2]}
            rowKey={(row) => String(row)}
            renderCell={() => <Skeleton height={16} />}
          />
        </div>
      ) : null}

      {!isLoading && summaries.length === 0 ? (
        <EmptyState
          title="No vaults are published yet."
          description="Registered strategies will appear here once their vaults are available."
          action={
            <button className="button-secondary" type="button" onClick={retry}>
              Try again
            </button>
          }
        />
      ) : null}

      {!isLoading && sorted.length > 0 ? (
        <Table
          caption="Ranked by return vs holding. Deposits are shown for context and never enter the ranking."
          columns={columns}
          rows={sorted}
          renderCell={renderCell}
          rowKey={(row) => String(row.id)}
          sortKey={sort.key}
          sortDir={sort.dir}
          onSort={handleSort}
        />
      ) : null}

      <p className="mt-6 max-w-2xl text-sm text-slate">
        Deposits are displayed but never ranked. Return vs holding is a dimensionless score, not a
        profit figure.
      </p>
    </div>
  );
}
