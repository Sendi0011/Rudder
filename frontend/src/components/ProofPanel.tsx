"use client";

import { useEffect, useState } from "react";
import { decodeErrorResult } from "viem";
import { usePublicClient } from "wagmi";
import { RudderVaultAbi } from "@/abis";
import { CHAIN_ID, explorerAddress, shortAddress, unichainSepolia } from "@/lib/chain";
import { ChainStatus, EmptyPanel, ErrorPanel } from "@/components/StatePanels";
import { useChainData } from "@/lib/chainData";
import { formatCount } from "@/lib/format";

type Outcome = {
  ok: boolean;
  title: string;
  detail: string;
  raw?: string;
};

type DecodedRevert = {
  name: string;
};

function isHexData(value: unknown): value is `0x${string}` {
  return typeof value === "string" && /^0x[0-9a-fA-F]*$/.test(value);
}

const reasons: Record<string, string> = {
  RebalanceOutOfBounds: "The range is outside the published limits.",
  TickNotAligned: "The ticks do not align with the pool spacing.",
  IntervalTooShort: "The rebalance came too soon after the last one.",
  SpotTwapDeviation: "The spot price moved too far from the average price.",
  PriceImpactTooHigh: "The price impact is above the published limit.",
  NavLossTooLarge: "The net asset value loss is above the published limit.",
  DailyNavLossBudgetExceeded: "The daily loss budget is exhausted.",
  OracleBad: "The price feed data is stale or missing.",
  NotCurator: "Only the assigned curator may rebalance.",
  Paused: "The vault is paused.",
  InvalidRangeWidth: "The range is wider than the published limit.",
  InvalidCenterShift: "The range center moved too far from the average price.",
};

function decodeRevert(data: unknown): DecodedRevert | null {
  if (isHexData(data)) {
    try {
      const decoded = decodeErrorResult({ abi: RudderVaultAbi, data });
      return { name: decoded.errorName };
    } catch {
      return null;
    }
  }
  if (
    typeof data === "object" &&
    data !== null &&
    "errorName" in data &&
    typeof (data as { errorName?: unknown }).errorName === "string"
  ) {
    return { name: (data as { errorName: string }).errorName };
  }
  return null;
}

function revertLabel(data: unknown): string | undefined {
  if (isHexData(data)) return data;
  const decoded = decodeRevert(data);
  if (decoded) return decoded.name;
  return typeof data === "string" ? data : undefined;
}

export default function ProofPanel() {
  const { data, isError, refetch } = useChainData();
  const publicClient = usePublicClient({ chainId: unichainSepolia.id });
  const [id, setId] = useState(0);
  const [lower, setLower] = useState("0");
  const [upper, setUpper] = useState("0");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const curator = data.curators.find((entry) => entry.id === id) ?? data.curators[0];
  const twap = data.twap[0]?.tick ?? 0;

  useEffect(() => {
    if (!curator) return;
    const half = curator.envelope.maxTwapDistanceTicks + 200;
    setLower(String(Math.round(twap - half)));
    setUpper(String(Math.round(twap + half)));
    setOutcome(null);
  }, [curator, twap]);

  async function simulate() {
    if (!curator || !publicClient) return;
    setBusy(true);
    setOutcome(null);
    try {
      await publicClient.simulateContract({
        address: curator.vault,
        abi: RudderVaultAbi,
        functionName: "rebalance",
        args: [Number(lower), Number(upper)],
        account: curator.curator,
      });
      setOutcome({
        ok: true,
        title: "Simulation accepted",
        detail: "This call passed the deployed vault checks. Nothing was signed, and chain state did not change.",
      });
    } catch (error) {
      const cause = error as { data?: unknown; cause?: { data?: unknown } };
      const rawData = cause.cause?.data ?? cause.data;
      const raw = revertLabel(rawData);
      const decoded = decodeRevert(rawData);
      setOutcome({
        ok: false,
        title: decoded ? `Rejected by ${decoded.name}` : "Simulation rejected",
        detail: decoded
          ? reasons[decoded.name] ?? "The vault rejected this call."
          : error instanceof Error
            ? error.message
            : "The vault rejected this call.",
        raw,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate">Read-only call · chain {CHAIN_ID}</p>
          <h2 className="mt-2 text-2xl">Simulation</h2>
        </div>
        <ChainStatus {...data} />
      </div>
      <p className="mt-6 max-w-2xl text-slate">
        This page simulates a curator rebalance against a deployed vault. No wallet is connected, no
        key is requested, and no transaction is signed or sent. Simulation does not change chain
        state.
      </p>
      {isError ? <ErrorPanel message="The live read failed." onRetry={() => void refetch()} /> : null}
      {!curator ? <EmptyPanel message="No strategies are registered." /> : null}
      {curator ? (
        <>
          <div className="mt-10 border-y border-rule py-6">
            <label className="block text-sm">
              Strategy
              <select
                className="field mt-2 w-full max-w-md"
                value={curator.id}
                onChange={(event) => setId(Number(event.target.value))}
                disabled={busy}
              >
                {data.curators.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    Strategy {entry.id} · {shortAddress(entry.vault)}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-6 flex flex-wrap gap-6">
              <label className="text-sm">
                New lower tick
                <input
                  className="field mt-2 w-40"
                  type="number"
                  value={lower}
                  onChange={(event) => setLower(event.target.value)}
                  disabled={busy}
                />
              </label>
              <label className="text-sm">
                New upper tick
                <input
                  className="field mt-2 w-40"
                  type="number"
                  value={upper}
                  onChange={(event) => setUpper(event.target.value)}
                  disabled={busy}
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  aria-busy={busy}
                  onClick={() => void simulate()}
                >
                  {busy ? "Simulating…" : "Simulate rebalance"}
                </button>
              </div>
            </div>
          </div>
          <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate">Vault</dt>
              <dd className="break-all">
                <a className="underline" href={explorerAddress(curator.vault)} target="_blank" rel="noreferrer">
                  {curator.vault}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-slate">Simulated caller</dt>
              <dd className="break-all">{curator.curator}</dd>
            </div>
            <div>
              <dt className="text-slate">Average price tick</dt>
              <dd className="numeric">{formatCount(twap)}</dd>
            </div>
            <div>
              <dt className="text-slate">Published distance limit</dt>
              <dd className="numeric">±{formatCount(curator.envelope.maxTwapDistanceTicks)} ticks</dd>
            </div>
          </dl>
          {outcome ? (
            <div className={`${outcome.ok ? "panel" : "error"} mt-8`} role="status">
              <p className="font-semibold">{outcome.title}</p>
              <p className="mt-1 text-sm text-slate">{outcome.detail}</p>
              {outcome.raw ? (
                <p className="numeric mt-2 break-all text-xs text-slate">Revert data: {outcome.raw}</p>
              ) : null}
            </div>
          ) : null}
          <p className="mt-8 border-t border-rule pt-4 text-xs text-slate">
            The pre-filled ticks sit outside the published distance limit, so the default run shows a
            rejection. Edit the ticks to test another range.
          </p>
        </>
      ) : null}
    </section>
  );
}
