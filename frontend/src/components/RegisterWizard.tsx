"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isAddress, parseEventLogs } from "viem";
import type { PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import { StrategyRegistryAbi, VaultFactoryAbi } from "@/abis";
import { CHAIN_ID, explorerAddress, poolKey } from "@/lib/chain";
import { strategyRegistryCalls } from "@/lib/contracts/strategyRegistry";
import { vaultFactoryCalls, vaultFactoryReads } from "@/lib/contracts/vaultFactory";
import { envelopeEffect, validateEnvelope } from "@/lib/envelope";
import { useNetworkGuard } from "@/lib/network";
import { useTransactionFlow } from "@/lib/transactions";
import { TIER_PRESETS } from "@/lib/tierPresets";
import type { Envelope } from "@/lib/types";
import {
  Button,
  Callout,
  EmptyState,
  ExplorerLink,
  Input,
  NumberInput,
  Stat,
  Stepper,
  TxStatus,
} from "@/ui";

type EnvelopeKey = keyof Envelope;

type VaultDetails = {
  address: `0x${string}`;
  strategyId?: bigint;
};

const ENVELOPE_FIELDS: readonly {
  key: EnvelopeKey;
  label: string;
  hint: string;
  suffix: string;
}[] = [
  {
    key: "maxRangeWidth",
    label: "Range width limit",
    hint: "Widest range a rebalance may set.",
    suffix: "ticks",
  },
  {
    key: "maxCenterShift",
    label: "Center move limit",
    hint: "How far the range center may move from the current price.",
    suffix: "ticks",
  },
  {
    key: "maxTwapDistanceTicks",
    label: "Price distance limit",
    hint: "How far a range bound may sit from the average price.",
    suffix: "ticks",
  },
  {
    key: "minRebalanceInterval",
    label: "Rebalance interval",
    hint: "Least time between rebalances.",
    suffix: "seconds",
  },
  {
    key: "maxPriceImpactBps",
    label: "Price-impact cap",
    hint: "Highest price impact allowed on a rebalance; the protocol cap is 50 bps.",
    suffix: "bps",
  },
  {
    key: "maxNavLossBps",
    label: "Per-rebalance loss cap",
    hint: "Largest single rebalance loss allowed.",
    suffix: "bps",
  },
  {
    key: "maxDailyNavLossBps",
    label: "Daily rebalance-loss cap",
    hint: "Loss budget across one day.",
    suffix: "bps",
  },
];

function valuesFromEnvelope(envelope: Envelope): Record<EnvelopeKey, string> {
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

function envelopeFromValues(values: Record<EnvelopeKey, string>): Envelope {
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

function logField(log: { args?: unknown }, field: string): unknown {
  if (typeof log.args !== "object" || log.args === null) return undefined;
  return (log.args as Record<string, unknown>)[field];
}

async function strategyIdFromReceipt(
  client: PublicClient,
  hash: `0x${string}`,
  curator?: string,
): Promise<bigint | undefined> {
  const receipt = await client.getTransactionReceipt({ hash });
  const logs = parseEventLogs({
    abi: StrategyRegistryAbi,
    eventName: "StrategyRegistered",
    logs: receipt.logs,
  });
  const match =
    logs.find((log) => {
      const found = logField(log, "curator");
      return (
        typeof found === "string" &&
        typeof curator === "string" &&
        found.toLowerCase() === curator.toLowerCase()
      );
    }) ?? logs[0];
  const id = match ? logField(match, "id") : undefined;
  return typeof id === "bigint" ? id : undefined;
}

async function vaultFromReceipt(
  client: PublicClient,
  hash: `0x${string}`,
): Promise<VaultDetails | undefined> {
  const receipt = await client.getTransactionReceipt({ hash });
  const logs = parseEventLogs({
    abi: VaultFactoryAbi,
    eventName: "VaultCreated",
    logs: receipt.logs,
  });
  const match = logs[0];
  const vault = match ? logField(match, "vault") : undefined;
  const id = match ? logField(match, "strategyId") : undefined;
  if (typeof vault !== "string" || !isAddress(vault)) return undefined;
  return {
    address: vault,
    ...(typeof id === "bigint" ? { strategyId: id } : {}),
  };
}

function isBusyPhase(phase: string): boolean {
  return phase === "simulating" || phase === "signing" || phase === "pending";
}

export default function RegisterWizard() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<EnvelopeKey, string>>(() =>
    valuesFromEnvelope(TIER_PRESETS[0].envelope),
  );
  const [activePreset, setActivePreset] = useState<number | null>(0);
  const [strategyId, setStrategyId] = useState<string | undefined>(undefined);
  const [manualStrategyId, setManualStrategyId] = useState("");
  const [strategyLogMissing, setStrategyLogMissing] = useState(false);
  const [feeCapInput, setFeeCapInput] = useState("1000");
  const [maxFeeBps, setMaxFeeBps] = useState<number | undefined>(undefined);
  const [feeReadFailed, setFeeReadFailed] = useState(false);
  const [vaultDetails, setVaultDetails] = useState<VaultDetails | undefined>(undefined);
  const [vaultLogMissing, setVaultLogMissing] = useState(false);

  const parsedStrategyHash = useRef<`0x${string}` | undefined>(undefined);
  const parsedVaultHash = useRef<`0x${string}` | undefined>(undefined);

  const { isConnected, wrongChain, message, switchChain, switching } = useNetworkGuard();
  const publicClient = usePublicClient({ chainId: CHAIN_ID });
  const registerFlow = useTransactionFlow();
  const vaultFlow = useTransactionFlow();

  const envelope = envelopeFromValues(values);
  const entryReasons = ENVELOPE_FIELDS.filter(
    ({ key }) => !/^-?\d+$/.test(values[key].trim()),
  ).map(({ label }) => `Enter a whole number for ${label.toLowerCase()}.`);
  const reasons = [...entryReasons, ...validateEnvelope(envelope)];
  const effect = envelopeEffect(envelope);
  const canWrite = isConnected && !wrongChain;

  const manualStrategyValid =
    /^\d+$/.test(manualStrategyId.trim()) && BigInt(manualStrategyId.trim()) > 0n;
  const resolvedStrategyId = strategyId ?? (manualStrategyValid ? manualStrategyId.trim() : undefined);

  const rawFeeCap = feeCapInput.trim();
  const feeCap = Number(rawFeeCap);
  const feeCapIssues: string[] = [];
  if (!/^\d+$/.test(rawFeeCap)) {
    feeCapIssues.push("Enter a whole fee cap in basis points.");
  } else if (maxFeeBps === undefined) {
    feeCapIssues.push("The fee cap limit is not available yet.");
  } else if (feeCap < 1 || feeCap > maxFeeBps) {
    feeCapIssues.push(`Fee cap must be between 1 and ${maxFeeBps} bps.`);
  }

  function choosePreset(index: number): void {
    const preset = TIER_PRESETS[index];
    if (!preset) return;
    setValues(valuesFromEnvelope(preset.envelope));
    setActivePreset(index);
  }

  function updateField(key: EnvelopeKey, value: string): void {
    setValues((current) => ({ ...current, [key]: value }));
    setActivePreset(null);
  }

  async function registerStrategy(): Promise<void> {
    if (!canWrite || reasons.length > 0 || isBusyPhase(registerFlow.phase)) return;
    setStrategyId(undefined);
    setManualStrategyId("");
    setStrategyLogMissing(false);
    await registerFlow.run(strategyRegistryCalls.registerStrategy(envelope), {
      successMessage: "Strategy registered.",
    });
  }

  async function createVault(): Promise<void> {
    if (
      !canWrite ||
      !resolvedStrategyId ||
      !publicClient ||
      feeCapIssues.length > 0 ||
      isBusyPhase(vaultFlow.phase)
    ) {
      return;
    }
    setVaultDetails(undefined);
    setVaultLogMissing(false);
    await vaultFlow.run(
      vaultFactoryCalls.createVault(BigInt(resolvedStrategyId), poolKey, feeCap),
      { successMessage: "Vault created." },
    );
  }

  useEffect(() => {
    if (!publicClient) return;
    let active = true;
    setFeeReadFailed(false);
    void vaultFactoryReads
      .protocolMaxFeeBps(publicClient)
      .then((value) => {
        if (active) setMaxFeeBps(Number(value));
      })
      .catch(() => {
        if (active) {
          setMaxFeeBps(undefined);
          setFeeReadFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [publicClient]);

  useEffect(() => {
    if (
      registerFlow.phase !== "confirmed" ||
      !registerFlow.hash ||
      !publicClient ||
      parsedStrategyHash.current === registerFlow.hash
    ) {
      return;
    }
    parsedStrategyHash.current = registerFlow.hash;
    let active = true;
    setStrategyLogMissing(false);
    void strategyIdFromReceipt(publicClient, registerFlow.hash, registerFlow.history[0]?.address)
      .then((id) => {
        if (!active) return;
        if (id === undefined) {
          setStrategyLogMissing(true);
          return;
        }
        setStrategyId(id.toString());
        setManualStrategyId(id.toString());
      })
      .catch(() => {
        if (active) setStrategyLogMissing(true);
      });
    return () => {
      active = false;
    };
  }, [registerFlow.phase, registerFlow.hash, registerFlow.history, publicClient]);

  useEffect(() => {
    if (
      vaultFlow.phase !== "confirmed" ||
      !vaultFlow.hash ||
      !publicClient ||
      parsedVaultHash.current === vaultFlow.hash
    ) {
      return;
    }
    parsedVaultHash.current = vaultFlow.hash;
    let active = true;
    setVaultLogMissing(false);
    void vaultFromReceipt(publicClient, vaultFlow.hash)
      .then((details) => {
        if (!active) return;
        if (details === undefined) {
          setVaultLogMissing(true);
          return;
        }
        setVaultDetails(details);
      })
      .catch(() => {
        if (active) setVaultLogMissing(true);
      });
    return () => {
      active = false;
    };
  }, [vaultFlow.phase, vaultFlow.hash, publicClient]);

  const vaultStrategyId = vaultDetails?.strategyId?.toString() ?? resolvedStrategyId;

  return (
    <section data-testid="register-wizard" className="border-t border-rule py-10">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div>
          <p className="text-sm text-slate">Curator setup</p>
          <h2 className="mt-2 text-2xl">Register a strategy and create a vault</h2>
        </div>
        <p className="text-sm text-slate">Unichain Sepolia · chain {CHAIN_ID}</p>
      </div>

      {wrongChain && message ? (
        <Callout tone="warning" title="Wrong network">
          <p>{message}</p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={switchChain}
            loading={switching}
          >
            Switch network
          </Button>
        </Callout>
      ) : null}
      {!isConnected ? (
        <Callout tone="info" title="Wallet required">
          <p>Connect a wallet to sign the registration and vault creation transactions.</p>
        </Callout>
      ) : null}

      <div className="mt-8">
        <Stepper
          steps={["Range limits", "Register strategy", "Create vault", "Next steps"]}
          current={step}
        >
          {step === 0 ? (
            <div>
              <h3 className="text-xl">Pick your range limits</h3>
              <p className="mt-2 text-sm text-slate">
                Start from a published tier or enter your own limits for all seven fields.
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                {TIER_PRESETS.map((preset, index) => (
                  <Button
                    key={preset.label}
                    variant={activePreset === index ? "primary" : "secondary"}
                    onClick={() => choosePreset(index)}
                  >
                    {preset.label}
                  </Button>
                ))}
                <Button
                  variant={activePreset === null ? "primary" : "quiet"}
                  onClick={() => setActivePreset(null)}
                >
                  Custom
                </Button>
              </div>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {ENVELOPE_FIELDS.map((field) => (
                  <NumberInput
                    key={field.key}
                    label={field.label}
                    hint={field.hint}
                    suffix={field.suffix}
                    value={values[field.key]}
                    onValueChange={(value) => updateField(field.key, value)}
                    error={
                      ENVELOPE_FIELDS.some(
                        (item) => item.key === field.key && entryReasons.length > 0,
                      ) && !/^-?\d+$/.test(values[field.key].trim())
                        ? "Enter a whole number."
                        : undefined
                    }
                  />
                ))}
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat
                  label="Daily rebalance-loss cap"
                  value={effect.dailyLossPercent}
                  footnote="Loss budget per day"
                />
                <Stat
                  label="Price-impact cap"
                  value={effect.maxPriceImpactPercent}
                  footnote="Per rebalance"
                />
                <Stat
                  label="Width limit"
                  value={`${effect.widthTicks} ticks`}
                  footnote="Maximum range width"
                />
                <Stat
                  label="Move limit"
                  value={`${effect.maxMoveTicks} ticks`}
                  footnote="Maximum center move"
                />
              </div>

              {reasons.length > 0 ? (
                <ul data-testid="envelope-reasons" className="mt-6 list-disc pl-5 text-sm text-slate">
                  {reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              ) : (
                <p data-testid="envelope-reasons" className="mt-6 text-sm text-slate">
                  These values pass the local checks. The registry checks them on-chain as well.
                </p>
              )}

              <div className="mt-8 flex gap-2">
                <Button onClick={() => setStep(1)} disabled={reasons.length > 0}>
                  Continue
                </Button>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div>
              <h3 className="text-xl">Register the strategy</h3>
              <p className="mt-2 text-sm text-slate">
                The transaction is checked before your wallet opens. Confirm it to store these
                limits on-chain.
              </p>
              <div className="mt-6 flex gap-2">
                <Button
                  onClick={() => void registerStrategy()}
                  disabled={!canWrite || reasons.length > 0}
                  loading={isBusyPhase(registerFlow.phase)}
                >
                  Register strategy
                </Button>
              </div>
              <div className="mt-6">
                <TxStatus
                  status={registerFlow.phase}
                  hash={registerFlow.hash}
                  error={registerFlow.error}
                  explorerUrl={registerFlow.explorerUrl}
                />
              </div>

              {strategyLogMissing ? (
                <Callout tone="warning" title="Strategy id not found">
                  <p>
                    The transaction is confirmed. Open it on the explorer, then enter the strategy
                    id to continue.
                  </p>
                  {registerFlow.explorerUrl ? (
                    <p className="mt-2">
                      <ExplorerLink href={registerFlow.explorerUrl}>
                        View transaction
                      </ExplorerLink>
                    </p>
                  ) : null}
                </Callout>
              ) : null}

              {strategyId ? (
                <p data-testid="strategy-id" className="mt-6 text-lg">
                  Strategy {strategyId}
                </p>
              ) : (
                <div className="mt-6 max-w-sm">
                  <Input
                    data-testid="strategy-id"
                    label="Strategy id"
                    hint="Enter the id from the confirmed registration."
                    inputMode="numeric"
                    value={manualStrategyId}
                    onChange={(event) => setManualStrategyId(event.target.value)}
                    error={
                      manualStrategyId.length > 0 && !manualStrategyValid
                        ? "Enter a strategy id greater than 0."
                        : undefined
                    }
                  />
                </div>
              )}

              <div className="mt-8 flex gap-2">
                <Button variant="secondary" onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button
                  onClick={() => setStep(2)}
                  disabled={!resolvedStrategyId}
                >
                  Continue
                </Button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <h3 className="text-xl">Create the vault</h3>
              <p className="mt-2 text-sm text-slate">
                Strategy {resolvedStrategyId} will be bound to the deployed seed pool.
              </p>
              <div className="mt-6 max-w-sm">
                <NumberInput
                  label="Fee cap"
                  hint={
                    maxFeeBps === undefined
                      ? "Reading the protocol limit."
                      : `Allowed range: 1 to ${maxFeeBps} bps.`
                  }
                  suffix="bps"
                  value={feeCapInput}
                  onValueChange={setFeeCapInput}
                  min={1}
                  max={maxFeeBps}
                  error={feeCapIssues[0]}
                />
              </div>
              {feeReadFailed ? (
                <Callout tone="warning" title="Fee limit unavailable">
                  <p>The protocol limit could not be read. Reload the page to try again.</p>
                </Callout>
              ) : null}
              <div className="mt-6 flex gap-2">
                <Button
                  onClick={() => void createVault()}
                  disabled={!canWrite || feeCapIssues.length > 0 || !resolvedStrategyId}
                  loading={isBusyPhase(vaultFlow.phase)}
                >
                  Create vault
                </Button>
              </div>
              <div className="mt-6">
                <TxStatus
                  status={vaultFlow.phase}
                  hash={vaultFlow.hash}
                  error={vaultFlow.error}
                  explorerUrl={vaultFlow.explorerUrl}
                />
              </div>

              {vaultDetails ? (
                <div className="mt-6">
                  <p data-testid="vault-address" className="text-lg">
                    {vaultDetails.address}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-4 text-sm">
                    {vaultStrategyId ? (
                      <Link className="text-ink underline" href={`/vaults/${vaultStrategyId}`}>
                        Open vault detail
                      </Link>
                    ) : null}
                    <ExplorerLink href={explorerAddress(vaultDetails.address)}>
                      View vault on explorer
                    </ExplorerLink>
                  </div>
                </div>
              ) : null}

              {vaultLogMissing ? (
                <EmptyState
                  title="Vault address not found"
                  description="The transaction is confirmed. Open it on the explorer to find the new vault address."
                  action={
                    vaultFlow.explorerUrl ? (
                      <ExplorerLink href={vaultFlow.explorerUrl}>View transaction</ExplorerLink>
                    ) : undefined
                  }
                />
              ) : null}

              <div className="mt-8 flex gap-2">
                <Button variant="secondary" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)} disabled={!vaultDetails}>
                  Continue
                </Button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div>
              <h3 className="text-xl">Next steps for this vault</h3>
              <Callout tone="info" title="No range or deposits yet">
                <p>
                  This vault has no price range and no deposits until a curator rebalances and
                  deposits. The transaction above only created the vault and bound the strategy.
                </p>
              </Callout>
              <div className="mt-6 flex flex-wrap gap-4 text-sm">
                <Link className="text-ink underline" href="/for-curators">
                  Open curator console
                </Link>
                <Link className="text-ink underline" href="/deposits">
                  Open deposits
                </Link>
              </div>
              {vaultStrategyId ? (
                <p className="mt-4 text-sm text-slate">
                  <Link className="text-ink underline" href={`/vaults/${vaultStrategyId}`}>
                    View strategy {vaultStrategyId}
                  </Link>
                </p>
              ) : null}
            </div>
          ) : null}
        </Stepper>
      </div>
    </section>
  );
}
