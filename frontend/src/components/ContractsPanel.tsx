"use client";

import { useAccount } from "wagmi";
import ActivityFeed from "@/components/ActivityFeed";
import { ChainStatus } from "@/components/StatePanels";
import { addresses, CHAIN_ID, explorerAddress, migratorAddress, shortAddress } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import { rudderHookCalls } from "@/lib/contracts/rudderHook";
import { formatCount, PLACEHOLDER } from "@/lib/format";
import { useNetworkGuard } from "@/lib/network";
import { useProtocolData } from "@/lib/protocolData";
import { useTransactionFlow } from "@/lib/transactions";
import type { TransactionPhase } from "@/lib/transactions";
import {
  Badge,
  Button,
  Callout,
  CopyAddress,
  EmptyState,
  ExplorerLink,
  Skeleton,
  Stat,
  Table,
  TxStatus,
} from "@/ui";

type AddressValue = `0x${string}` | "";

interface AddressRow {
  key: string;
  label: string;
  address: AddressValue;
}

interface BindingRow {
  key: string;
  label: string;
  value: AddressValue | null;
  expected?: `0x${string}`;
}

interface BlockRow {
  key: string;
  label: string;
  block: number | null;
}

function sameAddress(a?: string | null, b?: string | null): boolean {
  return Boolean(a && b && a.toLowerCase() === b.toLowerCase());
}

function secondsLabel(value: number | bigint | null | undefined): string {
  if (value === null || value === undefined) return PLACEHOLDER;
  return `${formatCount(value)}s`;
}

function ageLabel(value: number | null): string {
  return value === null ? PLACEHOLDER : `${formatCount(value)}s ago`;
}

function readyLabel(value: boolean | null): string {
  if (value === null) return PLACEHOLDER;
  return value ? "Ready" : "Not ready";
}

function isBusy(phase: TransactionPhase): boolean {
  return phase === "simulating" || phase === "signing" || phase === "pending";
}

export default function ContractsPanel() {
  const protocol = useProtocolData();
  const chainData = useChainData();
  const { address } = useAccount();
  const network = useNetworkGuard();
  const pauseFlow = useTransactionFlow();

  const reads = protocol.data;
  const busy = isBusy(pauseFlow.phase);
  const ownerKnown = Boolean(reads.owner);
  const isOwner = sameAddress(address, reads.owner);
  const canWrite =
    ownerKnown &&
    isOwner &&
    network.isConnected &&
    !network.wrongChain &&
    reads.paused !== null &&
    !busy;
  const hasReads =
    reads.paused !== null ||
    reads.owner !== null ||
    reads.oracleReady !== null ||
    reads.observations !== null ||
    reads.hookFactory !== null;

  const reasons: string[] = [];
  if (!ownerKnown) reasons.push("The hook owner read is still loading or unavailable.");
  else if (!network.isConnected) reasons.push("Connect the owner wallet to change the pause state.");
  else if (!isOwner) {
    reasons.push(
      `Only ${shortAddress(reads.owner)} can change the pause state. Wallet ${shortAddress(address)} has read-only access.`,
    );
  }
  if (network.wrongChain && network.message) reasons.push(network.message);
  if (reads.paused === null) reasons.push("The current pause state is unavailable.");

  const addressRows: AddressRow[] = [
    { key: "pool-manager", label: "Pool manager", address: addresses.poolManager },
    { key: "hook", label: "Strategy hook", address: addresses.hook },
    { key: "registry", label: "Strategy registry", address: addresses.registry },
    { key: "factory", label: "Vault factory", address: addresses.factory },
    { key: "implementation", label: "Vault implementation", address: addresses.implementation },
    { key: "migrator", label: "Vault migrator", address: migratorAddress },
    { key: "token0", label: "Pool token 0", address: addresses.token0 },
    { key: "token1", label: "Pool token 1", address: addresses.token1 },
    { key: "router", label: "Router", address: addresses.router },
    { key: "vault0", label: "Seeded vault 0", address: addresses.vaults[0] ?? "" },
    { key: "vault1", label: "Seeded vault 1", address: addresses.vaults[1] ?? "" },
    { key: "vault2", label: "Seeded vault 2", address: addresses.vaults[2] ?? "" },
  ];

  const bindingRows: BindingRow[] = [
    { key: "owner", label: "Hook owner", value: reads.owner },
    { key: "hook-factory", label: "Hook → vault factory", value: reads.hookFactory, expected: addresses.factory },
    { key: "registry-factory", label: "Registry → factory", value: reads.registryFactory, expected: addresses.factory },
    { key: "factory-hook", label: "Vault factory → hook", value: reads.factoryHook, expected: addresses.hook },
    { key: "factory-registry", label: "Vault factory → registry", value: reads.factoryRegistry, expected: addresses.registry },
  ];

  const blockRows: BlockRow[] = [
    { key: "registry", label: "Strategy registry", block: reads.blocks.strategyRegistry ?? null },
    { key: "implementation", label: "Vault implementation", block: reads.blocks.vaultImplementation ?? null },
    { key: "hook", label: "Strategy hook", block: reads.blocks.rudderHook ?? null },
    { key: "factory", label: "Vault factory", block: reads.blocks.vaultFactory ?? null },
    { key: "hook-binding", label: "Hook factory binding", block: reads.blocks.hookSetVaultFactory ?? null },
    { key: "registry-binding", label: "Registry factory binding", block: reads.blocks.registrySetFactory ?? null },
    { key: "migrator", label: "Vault migrator", block: reads.blocks.vaultMigrator ?? null },
    { key: "seed", label: "Seed start", block: reads.blocks.seedStart ?? null },
    { key: "activity", label: "Activity start", block: reads.blocks.activityStart ?? null },
  ];

  async function changePaused(next: boolean): Promise<void> {
    if (!canWrite || reads.paused === next) return;
    const confirmed = await pauseFlow.run(rudderHookCalls.setPaused(next), {
      successMessage: next ? "Hook paused." : "Hook resumed.",
    });
    if (confirmed) await protocol.refetch();
  }

  return (
    <div className="space-y-12">
      <section aria-labelledby="contract-state-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate">Chain {CHAIN_ID} · Unichain Sepolia</p>
            <h2 id="contract-state-heading" className="mt-2 text-2xl">
              Contract state
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={chainData.data.source === "live" ? "positive" : "warning"}>
              {chainData.data.source === "live" ? "Live chain data" : "Recorded chain data"}
            </Badge>
            <ChainStatus {...chainData.data} />
            <Button variant="quiet" size="sm" onClick={() => void chainData.refetch()}>
              Refresh
            </Button>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-slate">
          Reads come from the deployed hook, registry and factory. The hook checks published limits
          against the price feed; ranking activity is listed below.
        </p>
        {chainData.isError ? (
          <div className="mt-6">
            <Callout tone="danger" title="Chain data did not load">
              <p>Retry the shared read before relying on the state shown here.</p>
              <Button variant="secondary" className="mt-3" onClick={() => void chainData.refetch()}>
                Retry
              </Button>
            </Callout>
          </div>
        ) : null}
        {protocol.isError ? (
          <div className="mt-6">
            <Callout tone="danger" title="Contract reads failed">
              <p>{protocol.error ?? "The RPC did not return a complete result."}</p>
              <Button variant="secondary" className="mt-3" onClick={() => void protocol.refetch()}>
                Retry
              </Button>
            </Callout>
          </div>
        ) : null}
        {protocol.isLoading ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="panel">
                <Skeleton lines={2} />
              </div>
            ))}
          </div>
        ) : !hasReads ? (
          <div className="mt-8">
            <EmptyState
              title="No contract state returned"
              description="The RPC did not return values for the hook, registry or factory. Retry the read or check the connection."
              action={
                <Button variant="secondary" onClick={() => void protocol.refetch()}>
                  Retry reads
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Stat
                label="Hook pause state"
                value={reads.paused === null ? PLACEHOLDER : reads.paused ? "Paused" : "Running"}
                footnote={
                  reads.paused === null
                    ? "The pause state is unavailable"
                    : reads.paused
                      ? "Hook checks are halted"
                      : "Hook checks are active"
                }
                tone={reads.paused === null ? "neutral" : reads.paused ? "warning" : "positive"}
              />
              <Stat
                label="Price feed ready"
                value={
                  <Badge
                    tone={
                      reads.oracleReady === null ? "neutral" : reads.oracleReady ? "positive" : "warning"
                    }
                  >
                    {readyLabel(reads.oracleReady)}
                  </Badge>
                }
                footnote="For the seeded pool"
              />
              <Stat
                label="Observations"
                value={<span className="numeric">{formatCount(reads.observations)}</span>}
                footnote="Stored samples for the price feed"
              />
              <Stat
                label="Last observation"
                value={<span className="numeric">{ageLabel(reads.lastObservationAge)}</span>}
                footnote="Age of the latest stored sample"
              />
              <Stat
                label="Published maximum age"
                value={<span className="numeric">{secondsLabel(reads.maxObservationAge)}</span>}
                footnote="Samples older than this are stale"
              />
              <Stat
                label="Average price window"
                value={<span className="numeric">{secondsLabel(reads.twapWindow)}</span>}
                footnote="Seconds used for the average price"
              />
              <Stat
                label="Capacity"
                value={<span className="numeric">{formatCount(reads.capacity)}</span>}
                footnote="Observation slots in the hook"
              />
            </div>
            <div className="mt-10">
              <h3 className="text-xl">Ownership and bindings</h3>
              <div className="mt-4">
                <Table<BindingRow>
                  caption="Addresses recorded in the deployed contracts"
                  columns={[
                    { key: "label", label: "Binding" },
                    { key: "value", label: "On-chain value" },
                    { key: "check", label: "Check" },
                  ]}
                  rows={bindingRows}
                  rowKey={(row) => row.key}
                  dense
                  renderCell={(row, key) => {
                    if (key === "label") return row.label;
                    if (key === "value") {
                      return row.value ? (
                        <ExplorerLink href={explorerAddress(row.value)}>
                          <span className="numeric">{shortAddress(row.value)}</span>
                        </ExplorerLink>
                      ) : (
                        PLACEHOLDER
                      );
                    }
                    if (!row.expected) return <Badge tone="neutral">Controller</Badge>;
                    if (!row.value) return <Badge tone="warning">Unread</Badge>;
                    return sameAddress(row.value, row.expected) ? (
                      <Badge tone="positive">Matches</Badge>
                    ) : (
                      <Badge tone="warning">Different</Badge>
                    );
                  }}
                />
              </div>
              <p className="mt-4 text-sm text-slate">
                Changing the factory binding is not offered here; the value above is read-only.
              </p>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="addresses-heading">
        <h2 id="addresses-heading" className="text-2xl">
          Deployed addresses
        </h2>
        <p className="mt-3 max-w-2xl text-slate">
          Every configured address links to the block explorer on chain {CHAIN_ID}.
        </p>
        <div className="mt-6">
          <Table<AddressRow>
            caption="Deployed addresses for this chain"
            columns={[
              { key: "label", label: "Contract" },
              { key: "address", label: "Address" },
              { key: "explorer", label: "Explorer" },
            ]}
            rows={addressRows}
            rowKey={(row) => row.key}
            dense
            renderCell={(row, key) => {
              if (key === "label") return row.label;
              if (key === "address") {
                return row.address ? (
                  <CopyAddress address={row.address} label={shortAddress(row.address)} />
                ) : (
                  PLACEHOLDER
                );
              }
              return row.address ? (
                <ExplorerLink href={explorerAddress(row.address)}>View on explorer</ExplorerLink>
              ) : (
                PLACEHOLDER
              );
            }}
          />
        </div>
      </section>

      <section aria-labelledby="deployment-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="deployment-heading" className="text-2xl">
            Deployment record
          </h2>
          <p className="text-sm text-slate">
            Deployed commit <span className="numeric">{reads.deployedCommit ?? PLACEHOLDER}</span>
          </p>
        </div>
        <div className="mt-6">
          <Table<BlockRow>
            caption="Start blocks recorded in the deployment data"
            columns={[
              { key: "label", label: "Contract or step" },
              { key: "block", label: "Start block", align: "right" },
            ]}
            rows={blockRows}
            rowKey={(row) => row.key}
            dense
            renderCell={(row, key) =>
              key === "label" ? row.label : <span className="numeric">{formatCount(row.block)}</span>
            }
          />
        </div>
      </section>

      <section aria-labelledby="owner-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="text-sm text-slate">Owner controls</p>
            <h2 id="owner-heading" className="mt-2 text-2xl">
              Pause state
            </h2>
          </div>
          <Badge tone={ownerKnown && isOwner ? "positive" : "neutral"}>
            {ownerKnown ? (isOwner ? "Owner wallet" : "Read only") : "Owner unknown"}
          </Badge>
        </div>
        <p className="mt-4 max-w-2xl text-slate">
          Only the recorded hook owner may pause or resume the hook. The call is simulated against
          chain state before your wallet opens.
        </p>
        {reasons.length > 0 ? (
          <div className="mt-6">
            <Callout tone="warning" title="Owner action unavailable">
              <ul className="list-disc pl-5">
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </Callout>
          </div>
        ) : null}
        {network.wrongChain ? (
          <div className="mt-4">
            <Button variant="secondary" onClick={network.switchChain} loading={network.switching}>
              Switch network
            </Button>
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            onClick={() => void changePaused(true)}
            disabled={!canWrite || reads.paused === true}
            loading={busy}
          >
            Pause hook
          </Button>
          <Button
            variant="secondary"
            onClick={() => void changePaused(false)}
            disabled={!canWrite || reads.paused === false}
            loading={busy}
          >
            Resume hook
          </Button>
        </div>
        <div className="mt-5 max-w-xl">
          <TxStatus
            status={pauseFlow.phase}
            hash={pauseFlow.hash}
            error={pauseFlow.error}
            explorerUrl={pauseFlow.explorerUrl}
          />
        </div>
      </section>

      <div className="border-t border-rule pt-10">
        <ActivityFeed />
      </div>
    </div>
  );
}
