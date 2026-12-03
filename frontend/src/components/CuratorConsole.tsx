"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { isAddress } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { CHAIN_ID, migratorAddress, poolKey, shortAddress } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import {
  ENVELOPE_LIMITS,
  effectivePriceImpactBps,
  isTighterEnvelope,
  validateEnvelope,
} from "@/lib/envelope";
import { countdown, formatCount, formatSigned, formatToken } from "@/lib/format";
import { rudderHookReads } from "@/lib/contracts/rudderHook";
import { rudderVaultCalls, rudderVaultReads } from "@/lib/contracts/rudderVault";
import { strategyRegistryCalls, strategyRegistryReads } from "@/lib/contracts/strategyRegistry";
import { vaultMigratorCalls } from "@/lib/contracts/vaultMigrator";
import { useNetworkGuard } from "@/lib/network";
import { sqrtPriceX96ToTick, tickToPrice } from "@/lib/price";
import { useTransactionFlow } from "@/lib/transactions";
import type { TransactionPhase } from "@/lib/transactions";
import type { ChainSnapshot, Curator, Envelope } from "@/lib/types";
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  Input,
  NumberInput,
  Stat,
  Table,
  Tabs,
  TxStatus,
} from "@/ui";

type EnvelopeKey = keyof Envelope;
type EnvelopeValues = Record<EnvelopeKey, string>;
type Flow = ReturnType<typeof useTransactionFlow>;

const ENVELOPE_FIELDS: readonly {
  key: EnvelopeKey;
  label: string;
  hint: string;
  suffix: string;
  unit: "ticks" | "seconds" | "bps";
}[] = [
  { key: "maxRangeWidth", label: "Range width limit", hint: "Range width a rebalance may set.", suffix: "ticks", unit: "ticks" },
  { key: "maxCenterShift", label: "Center move limit", hint: "How far the range center may move.", suffix: "ticks", unit: "ticks" },
  { key: "maxTwapDistanceTicks", label: "Price distance limit", hint: "How far a bound may sit from the average price.", suffix: "ticks", unit: "ticks" },
  { key: "minRebalanceInterval", label: "Rebalance interval", hint: "Least time between rebalances.", suffix: "seconds", unit: "seconds" },
  { key: "maxPriceImpactBps", label: "Price-impact cap", hint: "Price impact allowed on a rebalance; the protocol cap is 50 bps.", suffix: "bps", unit: "bps" },
  { key: "maxNavLossBps", label: "Per-rebalance loss cap", hint: "Single rebalance loss allowed.", suffix: "bps", unit: "bps" },
  { key: "maxDailyNavLossBps", label: "Daily rebalance-loss cap", hint: "Loss budget across one day.", suffix: "bps", unit: "bps" },
];

interface StrategyReads {
  envelope?: Envelope;
  pending?: { envelope: Envelope; unlockTime: bigint };
  loosenDelay?: bigint;
  registryCurator?: `0x${string}`;
  registryIsCurator?: boolean;
  vaultCurator?: `0x${string}`;
  feeRecipient?: `0x${string}`;
  rangeSet?: boolean;
  tickLower?: number;
  tickUpper?: number;
  lastRebalance?: bigint;
  lossBucket?: bigint;
  lastBucketUpdate?: number;
  pendingFees0?: bigint;
  pendingFees1?: bigint;
  twapWindow?: number;
  consultTwapTick?: number;
  consultSpotTick?: number;
}

interface LimitCheck {
  key: string;
  label: string;
  pass: boolean;
  detail: string;
}

interface EnvelopeRow {
  key: EnvelopeKey;
  label: string;
  current: number;
  queued?: number;
  proposed: number;
  unit: "ticks" | "seconds" | "bps";
}

function valuesFromEnvelope(envelope: Envelope): EnvelopeValues {
  return {
    maxRangeWidth: String(envelope.maxRangeWidth),
    maxCenterShift: String(envelope.maxCenterShift),
    maxTwapDistanceTicks: String(envelope.maxTwapDistanceTicks),
    minRebalanceInterval: String(envelope.minRebalanceInterval),
    maxPriceImpactBps: String(envelope.maxPriceImpactBps),
    maxNavLossBps: String(envelope.maxNavLossBps),
    maxDailyNavLossBps: String(envelope.maxDailyNavLossBps),
  };
}

function envelopeFromValues(values: EnvelopeValues): Envelope {
  function numberFor(key: EnvelopeKey): number {
    const parsed = Number(values[key].trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return {
    maxRangeWidth: numberFor("maxRangeWidth"),
    maxCenterShift: numberFor("maxCenterShift"),
    maxTwapDistanceTicks: numberFor("maxTwapDistanceTicks"),
    minRebalanceInterval: numberFor("minRebalanceInterval"),
    maxPriceImpactBps: numberFor("maxPriceImpactBps"),
    maxNavLossBps: numberFor("maxNavLossBps"),
    maxDailyNavLossBps: numberFor("maxDailyNavLossBps"),
  };
}

function wholeValues(values: EnvelopeValues): boolean {
  return ENVELOPE_FIELDS.every(({ key }) => /^-?\d+$/.test(values[key].trim()));
}

function isBusy(phase: TransactionPhase): boolean {
  return phase === "simulating" || phase === "signing" || phase === "pending";
}

function sameAddress(a?: string, b?: string): boolean {
  return Boolean(a && b && a.toLowerCase() === b.toLowerCase());
}

function ignoreReadError<T>(promise: Promise<T>): Promise<T | undefined> {
  return promise.catch(() => undefined);
}

function reasonCallout(title: string, reasons: string[]) {
  if (reasons.length === 0) return null;
  return (
    <Callout tone="warning" title={title}>
      <ul className="list-disc pl-5">
        {reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </Callout>
  );
}

function bucketValues(envelope: Envelope, reads: StrategyReads, now: number) {
  const capacity = Math.floor((envelope.maxDailyNavLossBps * 1_000_000) / 2);
  const refillPerSecond = Math.floor(capacity / 86_400);
  const stored = reads.lossBucket === undefined ? 0 : Number(reads.lossBucket);
  const elapsed = reads.lastBucketUpdate === undefined ? 0 : Math.max(0, now - reads.lastBucketUpdate);
  const bucket = Math.max(0, stored - elapsed * refillPerSecond);
  const remaining = Math.max(0, capacity - bucket);
  const fullRefill = refillPerSecond > 0 ? Math.ceil(bucket / refillPerSecond) : undefined;
  return { capacity, refillPerSecond, bucket, remaining, fullRefill, elapsed };
}

function buildChecks(input: {
  envelope: Envelope;
  lower: number;
  upper: number;
  twapTick: number;
  spotTick?: number;
  oldLower?: number;
  oldUpper?: number;
  rangeSet?: boolean;
  lastRebalance?: bigint;
  now: number;
  capacity: number;
  remaining: number;
}): LimitCheck[] {
  const width = input.upper - input.lower;
  const center = (input.lower + input.upper) / 2;
  const oldCenter =
    input.oldLower !== undefined && input.oldUpper !== undefined
      ? (input.oldLower + input.oldUpper) / 2
      : undefined;
  const centerShift =
    input.rangeSet && oldCenter !== undefined ? Math.abs(center - oldCenter) : undefined;
  const last = input.lastRebalance === undefined ? undefined : Number(input.lastRebalance);
  const elapsed = last === undefined ? undefined : input.now - last;
  const impactBps =
    input.spotTick === undefined
      ? undefined
      : Math.round(Math.abs(tickToPrice(input.spotTick) / tickToPrice(input.twapTick) - 1) * 10_000);

  return [
    {
      key: "width",
      label: "Range width",
      pass: input.lower < input.upper && width <= input.envelope.maxRangeWidth,
      detail: `${formatCount(width)} against ${formatCount(input.envelope.maxRangeWidth)} ticks`,
    },
    {
      key: "center",
      label: "Center shift",
      pass:
        centerShift === undefined || centerShift <= input.envelope.maxCenterShift,
      detail:
        centerShift === undefined
          ? "No range is set on this vault."
          : `${formatSigned(centerShift, "ticks")} against ${formatCount(input.envelope.maxCenterShift)} ticks`,
    },
    {
      key: "twap",
      label: "TWAP distance",
      pass: Math.abs(center - input.twapTick) <= input.envelope.maxTwapDistanceTicks,
      detail: `${formatCount(Math.abs(center - input.twapTick))} against ${formatCount(input.envelope.maxTwapDistanceTicks)} ticks`,
    },
    {
      key: "interval",
      label: "Rebalance interval",
      pass: elapsed === undefined || elapsed >= input.envelope.minRebalanceInterval,
      detail:
        elapsed === undefined
          ? "No prior rebalance is recorded."
          : elapsed >= input.envelope.minRebalanceInterval
            ? `${formatCount(elapsed)} seconds since the last rebalance`
            : `Wait ${countdown(input.envelope.minRebalanceInterval - elapsed)}`,
    },
    {
      key: "impact",
      label: "Price impact",
      pass: impactBps !== undefined && impactBps <= effectivePriceImpactBps(input.envelope),
      detail:
        impactBps === undefined
          ? "Oracle quotes are unavailable; the shared check reads them again."
          : `${formatCount(impactBps)} indicative bps against ${formatCount(effectivePriceImpactBps(input.envelope))} bps`,
    },
    {
      key: "nav",
      label: "NAV loss",
      pass:
        input.envelope.maxNavLossBps <= 0 &&
        input.envelope.maxNavLossBps >= ENVELOPE_LIMITS.maxNavLossFloor,
      detail: `Cap ${formatSigned(input.envelope.maxNavLossBps, "bps")}; realized loss is checked against chain state.`,
    },
    {
      key: "budget",
      label: "Daily budget",
      pass:
        input.envelope.maxDailyNavLossBps > 0 &&
        input.envelope.maxDailyNavLossBps <= ENVELOPE_LIMITS.maxDailyNavLossBps &&
        input.remaining > 0,
      detail: `${formatCount(input.remaining)} of ${formatCount(input.capacity)} micro-bps left`,
    },
  ];
}

function EnvelopeForm({
  mode,
  testId,
  values,
  onValueChange,
  current,
  queued,
  reasons,
  canWrite,
  busy,
  onSubmit,
  onReset,
  flow,
}: {
  mode: "tighten" | "queue";
  testId: string;
  values: EnvelopeValues;
  onValueChange: (key: EnvelopeKey, value: string) => void;
  current: Envelope;
  queued?: Envelope;
  reasons: string[];
  canWrite: boolean;
  busy: boolean;
  onSubmit: () => void;
  onReset: () => void;
  flow: Flow;
}) {
  const complete = wholeValues(values);
  const next = envelopeFromValues(values);
  const issues = [
    ...ENVELOPE_FIELDS.filter(({ key }) => !/^-?\d+$/.test(values[key].trim())).map(
      ({ label }) => `Enter a whole number for ${label.toLowerCase()}.`,
    ),
    ...validateEnvelope(next),
  ];
  const tighter = isTighterEnvelope(current, next);
  const canSubmit =
    mode === "tighten" ? tighter : true;
  const disabled = reasons.length > 0 || issues.length > 0 || !canSubmit || !canWrite || busy || !complete;

  const rows: EnvelopeRow[] = ENVELOPE_FIELDS.map((field) => ({
    key: field.key,
    label: field.label,
    current: current[field.key],
    ...(queued ? { queued: queued[field.key] } : {}),
    proposed: next[field.key],
    unit: field.unit,
  }));

  return (
    <section data-testid={testId} className="mt-10 border-t border-rule pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-xl">{mode === "tighten" ? "Tighten the limits" : "Queue looser limits"}</h3>
        <Badge tone={tighter ? "positive" : "warning"}>
          {tighter ? "Within current limits" : "Looser than current"}
        </Badge>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-slate">
        {mode === "tighten"
          ? "A tighter cap may be written at once. Every field is compared with the current limits."
          : "Looser values enter a timelock. The queued values replace the current ones when the countdown ends."}
      </p>
      {reasonCallout(mode === "tighten" ? "Tightening is unavailable" : "Queueing is unavailable", reasons)}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {ENVELOPE_FIELDS.map((field) => (
          <NumberInput
            key={field.key}
            label={field.label}
            hint={field.hint}
            suffix={field.suffix}
            value={values[field.key]}
            onValueChange={(value) => onValueChange(field.key, value)}
            error={
              !/^-?\d+$/.test(values[field.key].trim()) ? "Enter a whole number." : undefined
            }
          />
        ))}
      </div>
      <div className="mt-6">
        <Table<EnvelopeRow>
          caption="Current, queued and proposed limit values"
          columns={[
            { key: "label", label: "Limit" },
            { key: "current", label: "Current", align: "right" },
            { key: "queued", label: "Queued", align: "right" },
            { key: "proposed", label: "Proposed", align: "right" },
            { key: "change", label: "Change", align: "right" },
          ]}
          rows={rows}
          rowKey={(row) => row.key}
          dense
          renderCell={(row, key) => {
            if (key === "label") return row.label;
            if (key === "queued") return row.queued === undefined ? "--" : formatCount(row.queued);
            if (key === "change") {
              const delta = row.proposed - row.current;
              const unit = row.unit === "seconds" ? "" : row.unit;
              return (
                <span className="numeric">
                  {formatSigned(delta, unit)}{row.unit === "seconds" ? " seconds" : ""}
                </span>
              );
            }
            const value = key === "current" ? row.current : row.proposed;
            return <span className="numeric">{formatCount(value)}</span>;
          }}
        />
      </div>
      {issues.length > 0 ? (
        <ul className="mt-5 list-disc pl-5 text-sm text-slate">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-slate">
          Local checks pass. {mode === "tighten" ? isTighterEnvelope(current, next) ? "Every field is at least as strict." : "Loosen a field through the queue instead." : "The timelock applies to any looser field."}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={onSubmit} disabled={disabled} loading={busy}>
          {mode === "tighten" ? "Tighten limits" : "Queue loosening"}
        </Button>
        <Button variant="quiet" onClick={onReset}>
          Reset values
        </Button>
      </div>
      <div className="mt-5 max-w-xl">
        <TxStatus
          status={flow.phase}
          hash={flow.hash}
          error={flow.error}
          explorerUrl={flow.explorerUrl}
        />
      </div>
    </section>
  );
}

function StrategyConsole({
  curator,
  data,
  now,
  twapTick,
}: {
  curator: Curator;
  data: ChainSnapshot;
  now: number;
  twapTick: number;
}) {
  const { address } = useAccount();
  const network = useNetworkGuard();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const [reads, setReads] = useState<StrategyReads>({});
  const [tab, setTab] = useState("envelope");
  const [tightenValues, setTightenValues] = useState<EnvelopeValues>(() =>
    valuesFromEnvelope(curator.envelope),
  );
  const [queueValues, setQueueValues] = useState<EnvelopeValues>(() =>
    valuesFromEnvelope(curator.envelope),
  );
  const [lowerTick, setLowerTick] = useState(curator.tickLower);
  const [upperTick, setUpperTick] = useState(curator.tickUpper);
  const [migrationTarget, setMigrationTarget] = useState("");

  const envelopeFlow = useTransactionFlow();
  const rebalanceFlow = useTransactionFlow();
  const feeFlow = useTransactionFlow();
  const pokeFlow = useTransactionFlow();
  const migrationFlow = useTransactionFlow();

  const strategyId = BigInt(curator.id);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void (async () => {
      const windowSeconds = await ignoreReadError(rudderHookReads.twapWindow(client));
      if (!active) return;
      const [
        envelope,
        pending,
        loosenDelay,
        registryCurator,
        registryIsCurator,
        vaultCurator,
        feeRecipient,
        rangeSet,
        tickLower,
        tickUpper,
        lastRebalance,
        lossBucket,
        lastBucketUpdate,
        pendingFees0,
        pendingFees1,
        consultTwap,
        consultSpot,
      ] = await Promise.all([
        ignoreReadError(strategyRegistryReads.getEnvelope(client, strategyId)),
        ignoreReadError(strategyRegistryReads.pendingEnvelope(client, strategyId)),
        ignoreReadError(strategyRegistryReads.loosenDelay(client)),
        ignoreReadError(strategyRegistryReads.getCurator(client, strategyId)),
        ignoreReadError(strategyRegistryReads.isCurator(client, strategyId, address ?? "0x0000000000000000000000000000000000000000")),
        ignoreReadError(rudderVaultReads.curator(client, curator.vault)),
        ignoreReadError(rudderVaultReads.feeRecipient(client, curator.vault)),
        ignoreReadError(rudderVaultReads.rangeSet(client, curator.vault)),
        ignoreReadError(rudderVaultReads.tickLower(client, curator.vault)),
        ignoreReadError(rudderVaultReads.tickUpper(client, curator.vault)),
        ignoreReadError(rudderVaultReads.lastRebalanceTimestamp(client, curator.vault)),
        ignoreReadError(rudderVaultReads.lossBucket(client, curator.vault)),
        ignoreReadError(rudderVaultReads.lastBucketUpdate(client, curator.vault)),
        ignoreReadError(rudderVaultReads.pendingFees0(client, curator.vault)),
        ignoreReadError(rudderVaultReads.pendingFees1(client, curator.vault)),
        ignoreReadError(rudderHookReads.consult(client, poolKey, windowSeconds ?? 0)),
        ignoreReadError(rudderHookReads.consult(client, poolKey, 0)),
      ]);
      if (!active) return;
      setReads({
        envelope,
        pending,
        loosenDelay,
        registryCurator,
        registryIsCurator,
        vaultCurator,
        feeRecipient,
        rangeSet,
        tickLower,
        tickUpper,
        lastRebalance,
        lossBucket,
        lastBucketUpdate,
        pendingFees0,
        pendingFees1,
        ...(windowSeconds === undefined ? {} : { twapWindow: windowSeconds }),
        ...(consultTwap === undefined ? {} : { consultTwapTick: sqrtPriceX96ToTick(consultTwap) }),
        ...(consultSpot === undefined ? {} : { consultSpotTick: sqrtPriceX96ToTick(consultSpot) }),
      });
    })();
    return () => {
      active = false;
    };
  }, [address, client, curator.vault, strategyId]);

  const current = reads.envelope ?? curator.envelope;
  const currentKey = ENVELOPE_FIELDS.map((field) => current[field.key]).join("|");

  useEffect(() => {
    setTightenValues(valuesFromEnvelope(current));
    setQueueValues(valuesFromEnvelope(current));
  }, [currentKey]);

  useEffect(() => {
    if (reads.tickLower !== undefined) setLowerTick(reads.tickLower);
    if (reads.tickUpper !== undefined) setUpperTick(reads.tickUpper);
  }, [reads.tickLower, reads.tickUpper]);

  const accountReasons: string[] = [];
  if (!network.isConnected) accountReasons.push("Connect a wallet before changing this strategy.");
  if (network.wrongChain && network.message) accountReasons.push(network.message);

  const permissionKnown = reads.registryIsCurator !== undefined || reads.vaultCurator !== undefined;
  const isCurator =
    reads.registryIsCurator === true ||
    sameAddress(address, reads.vaultCurator);
  const curatorReasons = [...accountReasons];
  if (!permissionKnown) curatorReasons.push("Curator permission is still loading.");
  else if (!isCurator) {
    curatorReasons.push(
      `Wallet ${shortAddress(address)} is not a curator for strategy ${curator.id}.`,
    );
  }

  const oracleReasons: string[] = [];
  if (!data.oracle.ready) oracleReasons.push("The oracle is not ready.");
  if (data.oracle.paused) oracleReasons.push("The oracle is paused.");
  if (data.oracle.samples < 2n) {
    oracleReasons.push(`The oracle has ${formatCount(data.oracle.samples)} observations; two are required.`);
  }

  const rebalanceReasons = [...curatorReasons, ...oracleReasons];
  const canWrite = curatorReasons.length === 0;
  const canClaim =
    accountReasons.length === 0 &&
    reads.feeRecipient !== undefined &&
    sameAddress(address, reads.feeRecipient);
  const claimReasons = [...accountReasons];
  if (reads.feeRecipient === undefined) claimReasons.push("The fee recipient is still loading.");
  else if (!sameAddress(address, reads.feeRecipient)) {
    claimReasons.push(`Only ${shortAddress(reads.feeRecipient)} may claim fees.`);
  }
  const canPoke = accountReasons.length === 0;
  const canMigrate =
    canWrite &&
    isAddress(migrationTarget) &&
    migrationTarget.toLowerCase() !== curator.vault.toLowerCase();

  const currentLower = reads.tickLower ?? curator.tickLower;
  const currentUpper = reads.tickUpper ?? curator.tickUpper;
  const currentCenter = (currentLower + currentUpper) / 2;
  const bucket = bucketValues(current, reads, now);
  const effectiveTwap = twapTick || reads.consultTwapTick || 0;
  const hasPending = Boolean(reads.pending && reads.pending.unlockTime > 0n);
  const pendingSeconds = hasPending && reads.pending
    ? Number(reads.pending.unlockTime) - now
    : undefined;
  const canApply =
    canWrite && hasPending && pendingSeconds !== undefined && pendingSeconds <= 0;

  function updateTighten(key: EnvelopeKey, value: string): void {
    setTightenValues((previous) => ({ ...previous, [key]: value }));
  }

  function updateQueue(key: EnvelopeKey, value: string): void {
    setQueueValues((previous) => ({ ...previous, [key]: value }));
  }

  async function tighten(): Promise<void> {
    if (!canWrite || !wholeValues(tightenValues) || isBusy(envelopeFlow.phase)) return;
    const next = envelopeFromValues(tightenValues);
    if (validateEnvelope(next).length > 0 || !isTighterEnvelope(current, next)) return;
    await envelopeFlow.run(strategyRegistryCalls.tightenEnvelope(strategyId, next), {
      successMessage: "Limits tightened.",
    });
  }

  async function queue(): Promise<void> {
    if (!canWrite || !wholeValues(queueValues) || isBusy(envelopeFlow.phase)) return;
    const next = envelopeFromValues(queueValues);
    if (validateEnvelope(next).length > 0) return;
    await envelopeFlow.run(strategyRegistryCalls.queueLoosenEnvelope(strategyId, next), {
      successMessage: "Loosening queued.",
    });
  }

  async function apply(): Promise<void> {
    if (!canApply || isBusy(envelopeFlow.phase)) return;
    await envelopeFlow.run(strategyRegistryCalls.applyLoosenEnvelope(strategyId), {
      successMessage: "Queued limits applied.",
    });
  }

  const checks = buildChecks({
    envelope: current,
    lower: lowerTick,
    upper: upperTick,
    twapTick: effectiveTwap,
    spotTick: reads.consultSpotTick,
    oldLower: currentLower,
    oldUpper: currentUpper,
    rangeSet: reads.rangeSet,
    lastRebalance: reads.lastRebalance,
    now,
    capacity: bucket.capacity,
    remaining: bucket.remaining,
  });

  const chart = useMemo(() => {
    const width = Math.max(
      2000,
      current.maxTwapDistanceTicks * 2,
      Math.abs(currentLower - effectiveTwap),
      Math.abs(currentUpper - effectiveTwap),
    );
    const min = Math.floor(Math.min(currentLower, currentUpper, lowerTick, upperTick, effectiveTwap - width) - 200);
    const max = Math.ceil(Math.max(currentLower, currentUpper, lowerTick, upperTick, effectiveTwap + width) + 200);
    const w = 720;
    const h = 240;
    const left = 56;
    const right = 20;
    const plot = w - left - right;
    const x = (tick: number) => left + ((tick - min) / Math.max(1, max - min)) * plot;
    const currentY = 55;
    const proposalY = 125;
    const twapY = 195;
    return {
      min,
      max,
      w,
      h,
      left,
      right,
      x,
      currentY,
      proposalY,
      twapY,
      currentLowerX: x(currentLower),
      currentUpperX: x(currentUpper),
      proposalLowerX: x(lowerTick),
      proposalUpperX: x(upperTick),
      twapX: x(effectiveTwap),
    };
  }, [current.maxTwapDistanceTicks, currentLower, currentUpper, effectiveTwap, lowerTick, upperTick]);

  const sliderStep = poolKey.tickSpacing > 0 ? poolKey.tickSpacing : 1;

  async function rebalance(): Promise<void> {
    if (rebalanceReasons.length > 0 || isBusy(rebalanceFlow.phase)) return;
    if (checks.some((check) => !check.pass) || lowerTick >= upperTick) return;
    await rebalanceFlow.run(rudderVaultCalls.rebalance(curator.vault, lowerTick, upperTick), {
      successMessage: "Rebalance confirmed.",
    });
  }

  async function claim(): Promise<void> {
    if (!canClaim || isBusy(feeFlow.phase)) return;
    await feeFlow.run(rudderVaultCalls.claimFees(curator.vault), {
      successMessage: "Fees claimed.",
    });
  }

  async function poke(): Promise<void> {
    if (!canPoke || isBusy(pokeFlow.phase)) return;
    await pokeFlow.run(rudderVaultCalls.pokeAlpha(curator.vault), {
      successMessage: "Ranking update confirmed.",
    });
  }

  async function migrate(): Promise<void> {
    if (!canMigrate || isBusy(migrationFlow.phase)) return;
    await migrationFlow.run(
      vaultMigratorCalls.migrate(curator.vault, migrationTarget as `0x${string}`),
      { successMessage: "Migration confirmed." },
    );
  }

  const panels: Record<string, ReactNode> = {
    envelope: (
      <div>
        <div data-testid="envelope-current">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="text-xl">Current limits and usage</h3>
            <Badge tone={isCurator ? "positive" : "neutral"}>
              {isCurator ? "Curator wallet" : "Read only"}
            </Badge>
          </div>
          <p className="mt-2 text-sm text-slate">
            Strategy {formatCount(curator.id)} · vault {shortAddress(curator.vault)} · registry curator{" "}
            {shortAddress(reads.registryCurator ?? curator.curator)} · vault curator{" "}
            {shortAddress(reads.vaultCurator)}
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Current range"
              value={`${formatSigned(currentLower, "ticks")} to ${formatSigned(currentUpper, "ticks")}`}
              footnote={`Width ${formatCount(currentUpper - currentLower)} ticks`}
            />
            <Stat
              label="Center versus TWAP"
              value={formatSigned(currentCenter - effectiveTwap, "ticks")}
              footnote={`TWAP ${formatSigned(effectiveTwap, "ticks")}`}
            />
            <Stat
              label="Last rebalance"
              value={countdown(reads.lastRebalance === undefined ? undefined : now - Number(reads.lastRebalance))}
              footnote="Time since the vault recorded a range"
            />
            <Stat
              label="Loosen delay"
              value={countdown(reads.loosenDelay === undefined ? undefined : Number(reads.loosenDelay))}
              footnote="Registry timelock for looser values"
            />
          </div>
          <div className="mt-6">
            <Table<EnvelopeRow>
              caption="Values read from the registry, with queued values when present"
              columns={[
                { key: "label", label: "Limit" },
                { key: "current", label: "Current", align: "right" },
                { key: "queued", label: "Queued", align: "right" },
              ]}
              rows={ENVELOPE_FIELDS.map((field) => ({
                key: field.key,
                label: field.label,
                current: current[field.key],
                ...(reads.pending ? { queued: reads.pending.envelope[field.key] } : {}),
                proposed: current[field.key],
                unit: field.unit,
              }))}
              rowKey={(row) => row.key}
              dense
              renderCell={(row, key) => {
                if (key === "label") return row.label;
                if (key === "queued") {
                  return hasPending && row.queued !== undefined ? formatCount(row.queued) : "--";
                }
                return <span className="numeric">{formatCount(row.current)}</span>;
              }}
            />
          </div>
          <div className="mt-6 border-y border-rule py-5">
            <h4 className="text-lg">Loss bucket</h4>
            <p className="mt-2 max-w-2xl text-sm text-slate">
              The daily cap of {formatCount(current.maxDailyNavLossBps)} bps gives{" "}
              {formatCount(bucket.capacity)} micro-bps of capacity. The stored bucket is{" "}
              {formatCount(reads.lossBucket)} micro-bps; the contract has decayed{" "}
              {formatCount(bucket.elapsed)} seconds since the last update, leaving{" "}
              {formatCount(bucket.bucket)} micro-bps charged and {formatCount(bucket.remaining)} available.
              Refill is {formatCount(bucket.refillPerSecond)} micro-bps per second, so a full window from
              the decayed level takes {countdown(bucket.fullRefill)}.
            </p>
            <p className="mt-2 text-sm text-slate">
              Last bucket update {countdown(reads.lastBucketUpdate === undefined ? undefined : now - reads.lastBucketUpdate)} ago.
            </p>
          </div>
        </div>

        <EnvelopeForm
          mode="tighten"
          testId="tighten-form"
          values={tightenValues}
          onValueChange={updateTighten}
          current={current}
          queued={reads.pending?.envelope}
          reasons={curatorReasons}
          canWrite={canWrite}
          busy={isBusy(envelopeFlow.phase)}
          onSubmit={() => void tighten()}
          onReset={() => setTightenValues(valuesFromEnvelope(current))}
          flow={envelopeFlow}
        />

        <section data-testid="queue-form" className="mt-10 border-t border-rule pt-8">
          <h3 className="text-xl">Queue loosening</h3>
          <p className="mt-2 max-w-2xl text-sm text-slate">
            A looser field waits for the registry delay. The queued values are shown beside the current
            limits in the table above.
          </p>
          {reasonCallout("Queueing is unavailable", curatorReasons)}
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ENVELOPE_FIELDS.map((field) => (
              <NumberInput
                key={field.key}
                label={field.label}
                hint={field.hint}
                suffix={field.suffix}
                value={queueValues[field.key]}
                onValueChange={(value) => updateQueue(field.key, value)}
                error={
                  !/^-?\d+$/.test(queueValues[field.key].trim())
                    ? "Enter a whole number."
                    : undefined
                }
              />
            ))}
          </div>
          {validateEnvelope(envelopeFromValues(queueValues)).length > 0 ? (
            <ul className="mt-5 list-disc pl-5 text-sm text-slate">
              {validateEnvelope(envelopeFromValues(queueValues)).map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-sm text-slate">
              Local checks pass. {isTighterEnvelope(current, envelopeFromValues(queueValues)) ? "These values are already tighter." : "Looser fields use the timelock."}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              onClick={() => void queue()}
              disabled={
                !canWrite ||
                !wholeValues(queueValues) ||
                validateEnvelope(envelopeFromValues(queueValues)).length > 0 ||
                isBusy(envelopeFlow.phase)
              }
              loading={isBusy(envelopeFlow.phase)}
            >
              Queue loosening
            </Button>
          </div>
          <div className="mt-6 border-y border-rule py-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={hasPending ? "warning" : "neutral"}>
                {hasPending ? "Loosening queued" : "No limits queued"}
              </Badge>
              <p className="text-sm text-slate">
                Delay {countdown(reads.loosenDelay === undefined ? undefined : Number(reads.loosenDelay))} · unlock in{" "}
                {countdown(pendingSeconds)}
              </p>
            </div>
            <div className="mt-4">
              <Button
                variant="secondary"
                onClick={() => void apply()}
                disabled={!canApply || isBusy(envelopeFlow.phase)}
                loading={isBusy(envelopeFlow.phase)}
              >
                Apply queued limits
              </Button>
            </div>
          </div>
          <div className="mt-5 max-w-xl">
            <TxStatus
              status={envelopeFlow.phase}
              hash={envelopeFlow.hash}
              error={envelopeFlow.error}
              explorerUrl={envelopeFlow.explorerUrl}
            />
          </div>
        </section>
      </div>
    ),
    rebalance: (
      <section data-testid="rebalance-planner" className="border-t border-rule pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="text-xl">Rebalance planner</h3>
          <Badge tone={checks.every((check) => check.pass) ? "positive" : "danger"}>
            {checks.filter((check) => check.pass).length} of {checks.length} local checks pass
          </Badge>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-slate">
          Move the two handles to plan a range. The chart marks the on-chain range, the proposed band
          and the latest time-weighted price. The shared transaction hook simulates the rebalance
          against chain state before your wallet opens.
        </p>
        {reasonCallout("Rebalance is unavailable", rebalanceReasons)}
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Input
            type="range"
            label="Lower handle"
            min={chart.min}
            max={chart.max}
            step={sliderStep}
            value={lowerTick}
            aria-valuetext={formatSigned(lowerTick, "ticks")}
            onChange={(event) => setLowerTick(Math.min(Number(event.target.value), upperTick - 1))}
            disabled={rebalanceReasons.length > 0}
          />
          <Input
            type="range"
            label="Upper handle"
            min={chart.min}
            max={chart.max}
            step={sliderStep}
            value={upperTick}
            aria-valuetext={formatSigned(upperTick, "ticks")}
            onChange={(event) => setUpperTick(Math.max(Number(event.target.value), lowerTick + 1))}
            disabled={rebalanceReasons.length > 0}
          />
          <NumberInput
            label="Lower tick"
            value={String(lowerTick)}
            onValueChange={(value) => {
              const parsed = Number(value);
              if (Number.isFinite(parsed)) setLowerTick(Math.min(Math.floor(parsed), upperTick - 1));
            }}
            suffix="ticks"
            disabled={rebalanceReasons.length > 0}
          />
          <NumberInput
            label="Upper tick"
            value={String(upperTick)}
            onValueChange={(value) => {
              const parsed = Number(value);
              if (Number.isFinite(parsed)) setUpperTick(Math.max(Math.floor(parsed), lowerTick + 1));
            }}
            suffix="ticks"
            disabled={rebalanceReasons.length > 0}
          />
        </div>
        <figure className="mt-6">
          <svg
            viewBox={`0 0 ${chart.w} ${chart.h}`}
            className="block w-full"
            role="img"
            aria-labelledby={`planner-title-${curator.id}`}
          >
            <title id={`planner-title-${curator.id}`}>
              Rebalance corridor for strategy {curator.id}
            </title>
            <desc>
              Three rows show the current vault ticks, the proposed lower and upper handles, and the
              latest time-weighted price tick from the chain data feed.
            </desc>
            <rect x={chart.left} y={20} width={chart.w - chart.left - chart.right} height={200} fill="var(--color-paper)" />
            <line x1={chart.left} x2={chart.w - chart.right} y1={chart.currentY} y2={chart.currentY} stroke="var(--color-slate)" strokeOpacity="0.4" />
            <line x1={chart.left} x2={chart.w - chart.right} y1={chart.proposalY} y2={chart.proposalY} stroke="var(--color-slate)" strokeOpacity="0.4" />
            <line x1={chart.left} x2={chart.w - chart.right} y1={chart.twapY} y2={chart.twapY} stroke="var(--color-slate)" strokeOpacity="0.4" />
            <line x1={chart.currentLowerX} x2={chart.currentUpperX} y1={chart.currentY} y2={chart.currentY} stroke="var(--color-accent)" strokeWidth="3" />
            <line x1={chart.currentLowerX} x2={chart.currentLowerX} y1={chart.currentY - 10} y2={chart.currentY + 10} stroke="var(--color-accent)" strokeWidth="3" />
            <line x1={chart.currentUpperX} x2={chart.currentUpperX} y1={chart.currentY - 10} y2={chart.currentY + 10} stroke="var(--color-accent)" strokeWidth="3" />
            <rect
              x={chart.proposalLowerX}
              y={chart.proposalY - 11}
              width={Math.max(2, chart.proposalUpperX - chart.proposalLowerX)}
              height={22}
              fill="var(--color-accent)"
              fillOpacity="0.2"
              stroke="var(--color-accent)"
              strokeWidth="2"
            />
            <line x1={chart.twapX} x2={chart.twapX} y1={chart.twapY - 12} y2={chart.twapY + 12} stroke="var(--color-ink)" strokeWidth="3" />
            <text x={chart.left} y={chart.currentY - 16} fontSize="11" fill="var(--color-slate)">Vault range</text>
            <text x={chart.left} y={chart.proposalY - 16} fontSize="11" fill="var(--color-slate)">Proposed band</text>
            <text x={chart.left} y={chart.twapY - 16} fontSize="11" fill="var(--color-slate)">Latest TWAP</text>
            <text className="numeric" x={chart.w - chart.right} y={chart.twapY + 4} textAnchor="end" fontSize="11" fill="var(--color-ink)">
              {formatSigned(data.twap[0]?.tick ?? effectiveTwap, "ticks")}
            </text>
            <text className="numeric" x={chart.left} y={chart.h - 8} fontSize="11" fill="var(--color-slate)">
              {formatSigned(chart.min, "ticks")}
            </text>
            <text className="numeric" x={chart.w - chart.right} y={chart.h - 8} textAnchor="end" fontSize="11" fill="var(--color-slate)">
              {formatSigned(chart.max, "ticks")}
            </text>
          </svg>
          <figcaption className="mt-3 text-xs text-slate">
            Accent marks: vault {formatSigned(currentLower, "ticks")} to {formatSigned(currentUpper, "ticks")} ·
            shaded band: proposed {formatSigned(lowerTick, "ticks")} to {formatSigned(upperTick, "ticks")} ·
            dark mark: TWAP {formatSigned(effectiveTwap, "ticks")}
          </figcaption>
        </figure>
        <div className="mt-6">
          <Table<LimitCheck>
            caption="Local limit checks; chain state is checked again during simulation"
            columns={[
              { key: "label", label: "Limit" },
              { key: "status", label: "Status" },
              { key: "detail", label: "Detail" },
            ]}
            rows={checks}
            rowKey={(row) => row.key}
            dense
            renderCell={(row, key) => {
              if (key === "label") return row.label;
              if (key === "status") {
                return <Badge tone={row.pass ? "positive" : "danger"}>{row.pass ? "Pass" : "Fail"}</Badge>;
              }
              return <span className="text-sm">{row.detail}</span>;
            }}
          />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            onClick={() => void rebalance()}
            disabled={rebalanceReasons.length > 0 || checks.some((check) => !check.pass) || lowerTick >= upperTick || isBusy(rebalanceFlow.phase)}
            loading={isBusy(rebalanceFlow.phase)}
          >
            Rebalance
          </Button>
        </div>
        <div className="mt-5 max-w-xl">
          <TxStatus
            status={rebalanceFlow.phase}
            hash={rebalanceFlow.hash}
            error={rebalanceFlow.error}
            explorerUrl={rebalanceFlow.explorerUrl}
          />
        </div>
      </section>
    ),
    fees: (
      <section data-testid="fee-actions" className="border-t border-rule pt-8">
        <h3 className="text-xl">Fees, ranking and migration</h3>
        <p className="mt-2 max-w-2xl text-sm text-slate">
          Fee claims go to the vault fee recipient. The ranking update may be called by any connected
          wallet. Migration appears only when a migrator address is deployed.
        </p>
        <div className="mt-5">
          <Table
            caption="Pending fees read from the vault"
            columns={[
              { key: "side", label: "Side" },
              { key: "amount", label: "Pending", align: "right" },
            ]}
            rows={[
              { side: "Token 0", amount: formatToken(reads.pendingFees0) },
              { side: "Token 1", amount: formatToken(reads.pendingFees1) },
            ]}
            rowKey={(row) => row.side}
            dense
            renderCell={(row, key) => (key === "side" ? row.side : <span className="numeric">{row.amount}</span>)}
          />
        </div>
        {reasonCallout("Fee claim unavailable", claimReasons)}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            onClick={() => void claim()}
            disabled={!canClaim || isBusy(feeFlow.phase)}
            loading={isBusy(feeFlow.phase)}
          >
            Claim fees
          </Button>
          <Button
            variant="secondary"
            onClick={() => void poke()}
            disabled={!canPoke || isBusy(pokeFlow.phase)}
            loading={isBusy(pokeFlow.phase)}
          >
            Update ranking
          </Button>
          <Badge tone="neutral">Anyone may call pokeAlpha</Badge>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <TxStatus
              status={feeFlow.phase}
              hash={feeFlow.hash}
              error={feeFlow.error}
              explorerUrl={feeFlow.explorerUrl}
            />
          </div>
          <div>
            <TxStatus
              status={pokeFlow.phase}
              hash={pokeFlow.hash}
              error={pokeFlow.error}
              explorerUrl={pokeFlow.explorerUrl}
            />
          </div>
        </div>
        <div className="mt-8 border-t border-rule pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <h4 className="text-lg">Migration</h4>
            <Badge tone={migratorAddress ? "positive" : "neutral"}>
              {migratorAddress ? `Migrator ${shortAddress(migratorAddress)}` : "No migrator deployed"}
            </Badge>
          </div>
          {migratorAddress ? (
            <div className="mt-5 max-w-xl">
              <ol className="list-decimal pl-5 text-sm text-slate">
                <li>Enter the destination vault address.</li>
                <li>Check the transaction shown by the shared hook.</li>
                <li>Confirm it in your wallet.</li>
              </ol>
              <div className="mt-5">
                <Input
                  label="Destination vault"
                  value={migrationTarget}
                  onChange={(event) => setMigrationTarget(event.target.value)}
                  hint={`Current source vault ${shortAddress(curator.vault)}`}
                  error={
                    migrationTarget.length > 0 && !isAddress(migrationTarget)
                      ? "Enter a valid address."
                      : isAddress(migrationTarget) && migrationTarget.toLowerCase() === curator.vault.toLowerCase()
                        ? "Choose a different vault."
                        : undefined
                  }
                />
              </div>
              {reasonCallout("Migration is unavailable", curatorReasons)}
              <div className="mt-5">
                <Button
                  variant="secondary"
                  onClick={() => void migrate()}
                  disabled={!canMigrate || isBusy(migrationFlow.phase)}
                  loading={isBusy(migrationFlow.phase)}
                >
                  Migrate position
                </Button>
              </div>
              <div className="mt-5">
                <TxStatus
                  status={migrationFlow.phase}
                  hash={migrationFlow.hash}
                  error={migrationFlow.error}
                  explorerUrl={migrationFlow.explorerUrl}
                />
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate">
              No migration step is shown because no migrator address is configured for this chain.
            </p>
          )}
        </div>
      </section>
    ),
  };

  return (
    <article className="border-t border-rule py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="text-sm text-slate">Strategy {formatCount(curator.id)}</p>
          <h2 className="mt-2 text-2xl">Curator controls</h2>
        </div>
        <Badge tone={isCurator ? "positive" : "neutral"}>
          {isCurator ? "Curator permission" : "Read only"}
        </Badge>
      </div>
      {reasonCallout("Writes are unavailable", curatorReasons)}
      <div className="mt-6">
        <Tabs
          items={[
            { id: "envelope", label: "Limits" },
            { id: "rebalance", label: "Rebalance" },
            { id: "fees", label: "Fees and migration" },
          ]}
          value={tab}
          onChange={setTab}
          panels={panels}
        />
      </div>
    </article>
  );
}

export default function CuratorConsole() {
  const { data, isError, refetch } = useChainData();
  const network = useNetworkGuard();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const twapTick = data.twap[0]?.tick ?? 0;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const reasons: string[] = [];
  if (!network.isConnected) reasons.push("Connect a wallet before changing a strategy.");
  if (network.wrongChain && network.message) reasons.push(network.message);
  if (!data.oracle.ready) reasons.push("The oracle is not ready.");
  if (data.oracle.paused) reasons.push("The oracle is paused.");

  return (
    <section data-testid="curator-console" className="border-t border-rule py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate">Curator console</p>
          <h2 className="mt-2 text-2xl">Strategy controls</h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={data.source === "live" ? "positive" : "warning"}>
            {data.source === "live" ? "Live chain reads" : "Recorded snapshot"}
          </Badge>
          <p className="text-sm text-slate">Chain {CHAIN_ID} · TWAP {formatSigned(twapTick, "ticks")}</p>
        </div>
      </div>
      {isError ? (
        <div className="mt-6">
          <Callout tone="danger" title="Chain reads failed">
            <p>The controls could not read the chain.</p>
            <Button variant="secondary" className="mt-3" onClick={() => void refetch()}>
              Try again
            </Button>
          </Callout>
        </div>
      ) : null}
      {data.source === "snapshot" && data.fallbackReason ? (
        <div className="mt-6">
          <Callout tone="warning" title="Recorded snapshot">
            <p>{data.fallbackReason}</p>
          </Callout>
        </div>
      ) : null}
      {reasonCallout("Some controls are unavailable", reasons)}
      {network.wrongChain ? (
        <div className="mt-4">
          <Button variant="secondary" onClick={network.switchChain} loading={network.switching}>
            Switch network
          </Button>
        </div>
      ) : null}
      {data.curators.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No strategies are registered"
            description="Register a strategy before using the curator controls."
            action={
              <Button variant="secondary" onClick={() => void refetch()}>
                Refresh reads
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {data.curators.map((curator) => (
            <StrategyConsole
              key={curator.id}
              curator={curator}
              data={data}
              now={now}
              twapTick={twapTick}
            />
          ))}
        </div>
      )}
    </section>
  );
}
