![Rudder: curated liquidity inside published limits](/og.svg)

<h1 align="center">Rudder</h1>

<p align="center">
  <strong>Trust the rules, not the manager.</strong><br>
  Bounded curator delegation for Uniswap v4 liquidity, with an exit the oracle cannot block.
</p>

<p align="center">
  <a href="https://github.com/Sendi0011/Rudder/actions/workflows/ci.yml"><img alt="Contracts CI" src="https://github.com/Sendi0011/Rudder/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/Sendi0011/Rudder/actions/workflows/frontend.yml"><img alt="Frontend CI" src="https://github.com/Sendi0011/Rudder/actions/workflows/frontend.yml/badge.svg"></a>
  <img alt="Uniswap v4" src="https://img.shields.io/badge/Uniswap-v4-FF007A">
  <img alt="Chain: Unichain Sepolia" src="https://img.shields.io/badge/chain-Unichain%20Sepolia-6C5CE7">
  <img alt="204 contract tests" src="https://img.shields.io/badge/contracts-204%20tests-0A7A5A">
  <img alt="Not audited" src="https://img.shields.io/badge/audit-not%20reviewed-B42318">
</p>

<p align="center">
  <a href="#the-problem">Why</a> ·
  <a href="#the-seven-rules-a-curator-cannot-break">Rules</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#deployed-contracts">Contracts</a> ·
  <a href="#contract-test-suite">Tests</a> ·
  <a href="#numbers">Evidence</a> ·
  <a href="#run-it-locally">Run</a> ·
  <a href="#documentation">Docs</a>
</p>

> **Status:** live contracts on Unichain Sepolia (chain `1301`). The hosted app and demo video are not
> published yet. Testnet only, not audited, no profit guarantee.

## At a glance

| | |
| --- | --- |
| What it is | A Uniswap v4 hook, a strategy registry, and a share-based vault for curated concentrated liquidity |
| Who steers | A registered curator chooses the range inside an on-chain envelope |
| Who holds funds | The vault; the curator has no withdrawal or transfer right |
| What is enforced | Range width, centre shift, TWAP distance, rebalance interval, spot-vs-TWAP impact, NAV-loss floor, daily loss budget |
| What cannot be blocked | LP exits remain available during oracle or registry failure; unavailable fee inputs mean zero fee and pro-rata settlement |
| Contract tests | **204 test functions** across **31 suites**: 186 standard, 8 fuzz, 10 stateful invariants |
| Mutation tests | **38 recorded mutants, 38 killed** by named regression tests |
| Invariant runs | **64 runs at depth 128**, with **887 / 897** handler calls before and after |
| Deployment | Unichain Sepolia, seeded with three vaults and a live TWAP |

## The problem

Curated liquidity is usually a trust exercise. A manager can widen a range, move the centre, churn
the position, or park liquidity away from the price. Depositors get a dashboard and a promise. When
the feed breaks, the exit is often the first thing that stops working.

Rudder moves the promise into the contracts. The curator gets a steering wheel, not the keys. Every
range move is checked in the same transaction against a published envelope, and an LP exit is built
to work even when the oracle, registry, or curator is unavailable.

**The result:** LPs keep custody, every bound is readable before deposit, and withdrawals do not
depend on a healthy price feed.

## The seven rules a curator cannot break

| # | Rule | Enforced by |
| --- | --- | --- |
| 1 | Range width, centre shift, TWAP distance, rebalance interval, price impact and NAV loss stay inside the vault's envelope. | `EnvelopeLib`, `RudderVault.rebalance`, `RudderHook`  |
| 2 | Spot may not sit more than the tighter of the envelope or the **50 bps protocol ceiling** away from the TWAP. | Deposit guard and pre/post rebalance swap checks  |
| 3 | One rebalance cannot lose more than **500 bps** of NAV at the TWAP. | `PROTOCOL_MAX_NAV_LOSS_BPS` |
| 4 | The daily leaky bucket cannot spend more than **1,000 bps**; a tighter budget takes effect immediately. | `PROTOCOL_MAX_DAILY_NAV_LOSS_BPS`, `RudderVault` bucket |
| 5 | A looser envelope must wait **24 hours** and clear the timelock. | `StrategyRegistry.LOOSEN_DELAY` |
| 6 | Oracle or registry failure cannot block withdrawals; when fee inputs are unavailable, the exit settles pro rata with zero fee. | `RudderVault.withdraw`  |
| 7 | Poking alpha cannot move funds, mint shares, or pay fees. | `RudderVault.pokeAlpha`  |

The envelope is stored per vault in the registry. Tightening is instant; loosening is delayed. The
curator can propose a range, but the vault checks it before liquidity moves.

## How it works

1. A curator registers a strategy with an `Envelope` in the registry.
2. The factory creates one vault for that strategy and pins one v4 hook.
3. An LP deposits token0 and token1 and receives shares.
4. The curator proposes a range; the vault checks it against the envelope.
5. The hook gates liquidity changes and records pre-swap ticks into a TWAP ring ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol)).
6. Performance fees are charged on positive value above holding, capped, and crystallized at withdrawal ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/libraries/NAVMath.sol)).
7. Alpha compares vault return with holding the deposited assets; AUM and volume never enter the score ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)).

![Rudder flow: LP deposits and curator ranges pass through vault envelope checks and the v4 hook; exits use vault shares](/rudder-flow.svg)

## Architecture

| Layer | Contract | Responsibility |
| --- | --- | --- |
| Enforcement | `RudderHook` | Gates liquidity changes, samples the pre-swap tick once per timestamp, serves the TWAP |
| Policy | `StrategyRegistry` | Stores envelopes and curators, handles instant tighten and delayed loosen, ranks alpha |
| Deployment | `VaultFactory` | Creates vaults, pins the hook, clamps the fee cap |
| Accounting | `RudderVault` | Shares, deposits, withdrawals, rebalances, fees, NAV loss, daily bucket |
| Migration | `VaultMigrator` | Moves a full LP position into a new vault in one transaction |
| Validation | `EnvelopeLib` | Validates fields, protocol ceilings, and strictness |
| Math | `NAVMath`, `MathLib`, `LiquidityLib` | NAV, fee, tick, and liquidity calculations |

Five contracts are deployed. The libraries are internal, so no external library deployment is
required. The frontend reads generated ABIs and deployment data from the same repository.

## Deployed contracts

The table below is generated from [`contracts/deployments.json`](https://github.com/Sendi0011/Rudder/raw/main/contracts/deployments.json) by
[`scripts/render-deployments.py`](https://github.com/Sendi0011/Rudder/raw/main/scripts/render-deployments.py) and checked by
[`scripts/check-docs.sh`](https://github.com/Sendi0011/Rudder/raw/main/scripts/check-docs.sh). Deployment record:
[`docs/DEPLOYMENTS.md`](/docs/deployments/). The hook address was mined for its permission bits, and
the miner skips occupied addresses, so a redeploy cannot collide with an existing hook
([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/script/Deploy.s.sol)).

<!-- BEGIN GENERATED DEPLOYMENTS -->
| Contract | Address | Explorer |
| --- | --- | --- |
| PoolManager | `0x00B036B58a818B1BC34d502D3fE730Db729e62AC` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x00b036b58a818b1bc34d502d3fe730db729e62ac) |
| RudderHook | `0xCAF13Fd7043EEd52d8FB5C720197093914c88880` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xcaf13fd7043eed52d8fb5c720197093914c88880) |
| StrategyRegistry | `0x4fE4950a62092D80CC6DCAd4dBF1Ce5Be69f6bBd` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x4fe4950a62092d80cc6dcad4dbf1ce5be69f6bbd) |
| VaultFactory | `0x69A341b91B9cb8Ae1964C7A093eF919a7D7B93F6` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x69a341b91b9cb8ae1964c7a093ef919a7d7b93f6) |
| RudderVault implementation | `0xFEc3ed584670f96E6bf61A4aBB8cf3A31626d3c5` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xfec3ed584670f96e6bf61a4abb8cf3a31626d3c5) |
| VaultMigrator | `0x86e13f5Ed4F1d33492ae694C1b17E8F1b553C864` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x86e13f5ed4f1d33492ae694c1b17e8f1b553c864) |
<!-- END GENERATED DEPLOYMENTS -->

### Seeded demo state

| Item | Address |
| --- | --- |
| PoolManager | `0x00B036B58a818B1BC34d502D3fE730Db729e62AC` |
| RudderHook | `0xCAF13Fd7043EEd52d8FB5C720197093914c88880` |
| Token0 | `0xB7f64648de5d9F9088b7fCb6F54d701cCbc67ebb` |
| Token1 | `0xfc06a9125CcF6c6ec8568E4FBEbBd3c4315Eb5cC` |
| Swap router | `0x8D33696373b2F1D2a54284B7766AF3065460A94A` |
| Vault0 | `0xdF57eBEFF203e59DE8903e95dAc0AAED230500eA` |
| Vault1 | `0x3C1E2FB276cd929f347F0cd740d65eb3fe1100CA` |
| Vault2 | `0xc7171a28a8970F9C0d19DB42717Ae90e66115b1e` |

The pool is seeded at tick `0` with fee `3000` and tick spacing `60`. Each vault holds
`200000000000000000000` total asset value in the seed run. The three seeded envelopes are:

| Tier | Max width | Max centre shift | Max TWAP distance | Min interval | Spot cap | NAV floor | Daily budget | Vault |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Conservative | 1,200 ticks | 600 ticks | 1,200 ticks | 3,600 s | 50 bps | -50 bps | 200 bps | Vault0 |
| Balanced | 2,400 ticks | 1,200 ticks | 2,400 ticks | 1,800 s | 50 bps | -100 bps | 500 bps | Vault1 |
| Aggressive | 4,800 ticks | 2,400 ticks | 4,800 ticks | 600 s | 50 bps | -200 bps | 1,000 bps | Vault2 |

Every seeded tier uses the same **50 bps** spot cap because that is the protocol ceiling. The
frontend preset table is not deployment data; the on-chain deployments and `contracts/seed.json` are
the source of truth.

## Protocol constants

| Constant | Value | Source |
| --- | ---: | --- |
| Max spot-vs-TWAP deviation | 50 bps | `RudderVault.PROTOCOL_MAX_PRICE_IMPACT_BPS` |
| Max single-rebalance NAV loss | 500 bps | `EnvelopeLib.PROTOCOL_MAX_NAV_LOSS_BPS` |
| Max daily NAV-loss budget | 1,000 bps | `EnvelopeLib.PROTOCOL_MAX_DAILY_NAV_LOSS_BPS` |
| Max performance fee | 2,000 bps | `RudderVault.PROTOCOL_MAX_FEE_BPS` |
| Envelope loosening delay | 24 hours | `StrategyRegistry.LOOSEN_DELAY` |
| TWAP window | 1,800 seconds | `RudderHook` |
| Oracle freshness bound | 3,600 seconds | `RudderHook` |
| Observation ring | 2,048 samples | `RudderHook` |

## Live proof

Transaction links are recorded in [`docs/DEPLOYMENTS.md`](/docs/deployments/). The deploy and seed
sequence is:

| Step | Transaction |
| --- | --- |
| Deploy StrategyRegistry | [0x39db...c103](https://sepolia.uniscan.xyz/tx/0x39db5ddf3f268a1466a031621b892ccd9904801832a835171b22393c908cc103) |
| Deploy RudderHook | [0x6c81...3a31](https://sepolia.uniscan.xyz/tx/0x6c81a0d8066e8b5d27fe202bdc98229d7a2ba429465f553504164317a24f3a31) |
| Deploy VaultFactory | [0x825d...93c7](https://sepolia.uniscan.xyz/tx/0x825d1c8b9d8d271c0b04e30807262a49777c7725c4ac11e1d2fe1f156d9693c7) |
| Bind hook to factory | [0x88f0...7677](https://sepolia.uniscan.xyz/tx/0x88f03c6fd01770302f295e80a1f252243de3c92fba42c71973041e12302d7677) |
| Bind registry to factory | [0xb9e5...aa4c](https://sepolia.uniscan.xyz/tx/0xb9e594068f75c91563dffc137e183c63ac8f879abe8a7ce50ac16d15697faa4c) |
| Deploy VaultMigrator | [0x7fed...c666](https://sepolia.uniscan.xyz/tx/0x7fed6fc4c3d213bb61e86a6a51106c22db8a88f89a9e0e7b238a577838a8c666) |
| Initialize pool | [0x3625...7e1a](https://sepolia.uniscan.xyz/tx/0x3625c72aac4507bc9fd2421eef725e05344f5a31958104bdc6d8496ec6c77e1a) |
| Register strategy 0 | [0x9cae...b838](https://sepolia.uniscan.xyz/tx/0x9cae467f7c4311856a075d2440d5991e400146ab6bc877bfbf0d36d4b7b0b838) |
| Create vault0 | [0x25c4...d930](https://sepolia.uniscan.xyz/tx/0x25c4839ae9c98129373e03b19ad4477074cb2a4128c54539bb2d26703b77d930) |
| Deposit vault0 | [0x26bb...ab04](https://sepolia.uniscan.xyz/tx/0x26bb68c677a894b93f513a7b0350a3dd2b28a23aff7b040f6954390120d8ab04) |
| Activity swap | [0xbd89...3086](https://sepolia.uniscan.xyz/tx/0xbd89da2e5fcb33a152363140902cd72fc13f7b4984ebe5e4678ca4e54bb63086) |

The deployment was broadcast on `2026-12-01` from commit
`a0b87c40b1e7d0934f8c5056801bdba29d901f15` with `forge 1.4.4-stable`. The recorded fork lifecycle
test passed at that commit ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/Fork.t.sol)).

## Contract test suite

All counts come from the source in [`contracts/test`](https://github.com/Sendi0011/Rudder/raw/main/contracts/test). There are **204 test
functions** across **31 suites**: **186 standard tests**, **8 fuzz tests**, and **10 stateful
invariant functions**. The 33 files include two shared bases, `RudderTestBase.sol` and
`RudderIntegrationBase.sol`.

| Suite | Tests | What it guards |
| --- | ---: | --- |
| `EnvelopeLib.t.sol` | 17 | Field validation, protocol ceilings, strictness |
| `EnvelopeExtremes.t.sol` | 4 | Extreme widths, shifts, intervals, loss budgets |
| `EnvelopeParity.t.sol` | 4 | Seed JSON, Solidity, and frontend envelope parity |
| `DailyBudget.t.sol` | 8 | Leaky bucket, refill, rounded charges, rejection |
| `RebalanceSwap.t.sol` | 12 | Pre/post spot checks, capped swaps, residual handling |
| `RebalanceBounds.t.sol` | 4 | Width, centre, interval, and NAV-loss bounds |
| `RebalanceAlphaCost.t.sol` | 3 | NAV and alpha cost accounting |
| `Registry.t.sol` | 23 | Registration, tightening, timelock, ranking, ring buffer |
| `Lifecycle.t.sol` | 26 | Deposit, fee, transfer, withdraw, stale oracle |
| `VaultGuards.t.sol` | 4 | Pause, caps, and access checks |
| `FeeMath.t.sol` | 4 | Fee arithmetic |
| `NAVMath.t.sol` | 5 | NAV and fee math |
| `ShareInflation.t.sol` | 2 | First-depositor inflation resistance |
| `Oracle.t.sol` | 9 | TWAP math, one sample per timestamp, window edges |
| `OracleDeviation.t.sol` | 4 | Spot-vs-TWAP guards |
| `Hook.t.sol` | 4 | Hook gates and callback behavior |
| `HookEnvelope.t.sol` | 8 | Hook-side envelope enforcement |
| `PokeAlpha.t.sol` | 5 | Checkpoint no-op on stale, no token flow |
| `WithdrawIndependence.t.sol` | 6 | Exit with oracle or registry failure |
| `WithdrawOracleSafety.t.sol` | 3 | Withdrawal safety around oracle states |
| `FactoryInit.t.sol` | 12 | Vault creation, fee caps, bindings |
| `DeployScriptTest.t.sol` | 2 | CREATE2 proxy and mined hook address |
| `Migrator.t.sol` | 2 | Full balance migration and cost basis |
| `SeedFlow.t.sol` | 1 | Seed order keeps the pool usable |
| `DepositGuardProfit.t.sol` | 5 | Deposit guard and profit paths |
| `Evidence.t.sol` | 6 | Evidence artifact generation |
| `PlaceboCurators.t.sol` | 1 | Placebo distribution |
| `WorstCaseBound.t.sol` | 1 | Daily bound over the horizon |
| `Invariants.t.sol` | 10 | 8 fuzz tests and 2 protocol invariants |
| `VaultInvariants.t.sol` | 8 | Share, envelope, NAV, bucket, redemption invariants |
| `Fork.t.sol` | 1 | Unichain Sepolia lifecycle |

### Fuzz and invariants

The eight fuzz functions cover range width, price impact, NAV loss, interval, fee caps, zero fee on
loss, proportional withdrawal, and split conservation. The ten stateful invariants cover created
vault registration, fee-cap ceilings, share conservation, envelope width, rebalance NAV-loss bound,
loss-bucket capacity, rolling daily budget, holdings covering redemptions, and action execution.

The recorded invariant run is **64 runs at depth 128**, with **887** handler calls before the run and
**897** after. The recorded revert rate is **101 bps** before and **100 bps** after. The run artifact
is [`evidence/invariant_runs.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/invariant_runs.json).

### Mutation tests

Thirty-eight source mutations are recorded in [`evidence/mutation.md`](https://github.com/Sendi0011/Rudder/blob/main/evidence/mutation.md). All
thirty-eight are killed by a named regression test. They cover envelope fields, hook gates, oracle
sampling, withdrawal independence, fee-on-transfer basis, price-impact ceilings, alpha history,
daily bucket refill and capacity, and registry validation.

### v4 enforcement checks

| Check | What it proves |
| --- | --- |
| Hook gate | `beforeAddLiquidity` allows only factory-created vaults  |
| Pre-swap sampling | `beforeSwap` records at most one sample per timestamp into a fixed ring  |
| Direct pool access | Vaults call `PoolManager.unlock` directly; no NFT position manager holds the position  |

## Proof

| Check | Source | What it shows |
| --- | --- | --- |
| Mutation results | [`evidence/mutation.md`](https://github.com/Sendi0011/Rudder/blob/main/evidence/mutation.md) | 38 mutants, 38 killed by named tests |
| Stateful invariants | [`evidence/invariant_runs.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/invariant_runs.json), [`contracts/test/Invariants.t.sol`](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/Invariants.t.sol), [`contracts/test/VaultInvariants.t.sol`](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/VaultInvariants.t.sol) | Recorded runs over trades, deposits, withdrawals, registrations, range changes, time, and settlement |
| Daily loss bound | [`evidence/worst_case_loss.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/worst_case_loss.json) | Observed rebalance-induced NAV loss stays within each daily budget in a local scenario |
| Claim map | [`docs/CLAIMS.md`](/docs/claims/) | Each claim names a code scope, a test, an artifact, a command, and a limit |
| Fork proof | [`contracts/test/Fork.t.sol`](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/Fork.t.sol), [`docs/DEPLOYMENTS.md`](/docs/deployments/) | Recorded fork lifecycle result and the live deployment record  |
| Threat model | [`docs/THREAT_MODEL.md`](/docs/threat_model/) | Attack rows tied to proving tests and killed mutants |
| v4 checks | [`contracts/src/RudderHook.sol`](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol), [`evidence/mutation.md`](https://github.com/Sendi0011/Rudder/blob/main/evidence/mutation.md) | Hook-gated adds, pre-swap sampling, and direct `PoolManager.unlock` use |

### Placebo curator sample

The local synthetic-path sample found no skill edge for the simple reactive strategy: the reactive
mean was `-1961` hundredths of a bps against a placebo mean of `-939` hundredths of a bps over `180`
placebo samples ([evidence](https://github.com/Sendi0011/Rudder/raw/main/evidence/placebo_curators.json)).  These are local
paths with fixed seeds, not live performance. The reactive mean sits below the placebo mean, so no
curator edge is claimed.

## Numbers

Local measurements from `FOUNDRY_PROFILE=ci forge test --match-contract EvidenceTest`.

- Oracle lookup gas: **9,583** early and **17,316** at capacity; the ring holds **2,048** observations,
  the TWAP window is **1,800** seconds, and the freshness bound is **3,600** seconds
  ([`evidence/oracle_gas.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/oracle_gas.json)).
- TWAP step response: spot moved from tick **-1** to **817** while the **1,800**\-second TWAP read
  **135** after **30** observations, a **682**\-tick gap from spot and **67** bps sqrt-price deviation
  ([`evidence/twap_accuracy.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/twap_accuracy.json)).
- Rebalance mandate: width **600** ticks, centre shift **0** ticks, elapsed **20** seconds since the
  prior rebalance, and NAV change **-5** bps ([`evidence/rebalance_bounds.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/rebalance_bounds.json)).
- Deposit guard: manipulated spot deviated **109** bps against a **50** bps envelope cap and **50** bps
  protocol cap before `SpotTwapDeviation` ([`evidence/deposit_guard.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/deposit_guard.json)).
- Ranking invariance: vaults at different sizes accrued the same alpha delta of **2,499,874,729,099,975**
  with **0** bps relative difference; mid-window deposit and withdrawal each changed alpha by **0**
  ([`evidence/flow_invariance.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/flow_invariance.json)).
- Rebalance cost: NAV fell **15** bps and alpha fell **15** bps; the hold basket stayed unchanged
  ([`evidence/rebalance_alpha_cost.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/rebalance_alpha_cost.json)).
- Churn ranking: across **3** rebalances the ranking gap was **200** bps against **249** bps summed cost
  ([`evidence/churner_alpha.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/churner_alpha.json)).
- Daily budget: over an **86,400**\-second horizon, the conservative tier pairs a **50** bps NAV-loss
  floor and a **3,600**\-second interval with a **200** bps budget, **200** bps bound, **198** bps observed
  across **16** rebalances; balanced uses **100** bps, **1,800** seconds, **500** bps, **500** bps,
  **495** bps and **33**; aggressive uses **200** bps, **600** seconds, **1,000** bps, **1,000** bps,
  **983** bps and **89**
  ([`evidence/worst_case_loss.json`](https://github.com/Sendi0011/Rudder/raw/main/evidence/worst_case_loss.json)).

## Evidence you can reproduce

Measurements are written only with an explicit switch. The artifacts and commands are listed in
[`docs/EVIDENCE.md`](/docs/evidence/) and [`evidence/README.md`](https://github.com/Sendi0011/Rudder/blob/main/evidence/README.md).

```sh
WRITE_EVIDENCE=1 FOUNDRY_PROFILE=ci forge test --match-contract EvidenceTest
WRITE_EVIDENCE=1 FOUNDRY_PROFILE=ci forge test --match-contract WorstCaseBoundTest
env K=30 FOUNDRY_OPTIMIZER=false FOUNDRY_VIA_IR=true WRITE_EVIDENCE=1 \
  forge test --match-contract PlaceboCuratorsTest --block-gas-limit 20000000000 -vv
WRITE_EVIDENCE=1 FOUNDRY_PROFILE=ci forge test --match-contract VaultInvariantsTest
bash scripts/mutation.sh
```

| Artifact | What it records |
| --- | --- |
| `oracle_gas.json` | Oracle lookup at the start and at ring capacity |
| `twap_accuracy.json` | Step response of the cumulative-tick TWAP |
| `rebalance_bounds.json` | Envelope fields around a rebalance |
| `deposit_guard.json` | Spot deviation against the deposit cap |
| `flow_invariance.json` | Alpha under size and flow changes |
| `rebalance_alpha_cost.json` | NAV and alpha loss from a rebalance |
| `churner_alpha.json` | Ranking gap against summed rebalance cost |
| `worst_case_loss.json` | Daily budget bounds against observed charged loss |
| `placebo_curators.json` | Curator alpha distribution in hundredths of a bps |
| `invariant_runs.json` | Invariant run settings and action counters |

## Run it locally

The contracts are live; the hosted app is not published yet. Run the static app locally against the
deployed testnet state:

```sh
git clone --recurse-submodules https://github.com/Sendi0011/Rudder.git
cd Rudder/frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Connect a wallet on Unichain Sepolia (chain `1301`), mint test tokens,
deposit, inspect the share preview, and withdraw. The app reads the generated deployment data and
ABIs; a read-only snapshot replays recorded data when the RPC fails. Local app commands do not
broadcast or deploy.

The `/proof` route simulates a rebalance against a deployed vault without a wallet signature. A
rejection shows the exact revert data and the broken limit.

## Build and test

Requires [Foundry](https://book.getfoundry.sh/) and initialized submodules.

```sh
git clone --recurse-submodules https://github.com/Sendi0011/Rudder.git && cd Rudder
forge fmt --check
forge build --via-ir
forge test --via-ir
```

`via-ir` is required because the default pipeline reports "Stack too deep" in
`RudderVault.withdraw`. A faster CI profile is available via `FOUNDRY_PROFILE=ci`
([source](https://github.com/Sendi0011/Rudder/raw/main/foundry.toml)).

The fork lifecycle test runs only when an RPC is configured:

```sh
UNICHAIN_SEPOLIA_RPC_URL=<rpc> forge test --match-contract ForkLifecycleTest -vvv
```

The frontend lives in `frontend/` and reads the generated deployment data and ABIs:

```sh
cd frontend
npm install
npm run lint
npm run typecheck
npm run test:unit
npm run test:e2e
npm run build
```

Frontend checks include **13 Vitest unit tests** plus Playwright suites for the app routes, docs
routes, accessibility, theme persistence, and the signature-free proof flow.

## Known limits

- The leaderboard is size-blind because alpha is a dimensionless return; a single-LP vault can be used
  to shape a rank ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol), [test](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/Registry.t.sol)).
- Deposits are priced at the TWAP. A local guard case measured spot `109` bps away from the TWAP
  before reverting ([evidence](https://github.com/Sendi0011/Rudder/raw/main/evidence/deposit_guard.json)).
- Performance fees are zero when the oracle is stale, and there is no high-water mark in the fee path
  ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol), [test](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/Lifecycle.t.sol)).
- The hold benchmark overstates skill: any return above holding the deposited assets counts,
  including passive LP yield and market direction ([source](/docs/known_limitations/)).
- The NAV-loss bound compounds accounting loss measured by the vault, not market-price drawdown. A
  same-price re-centre preserves NAV to first order, so the bound mainly catches rounding.
- The first deposit and first range-set bootstrap the oracle and set a one-way exemption. Later
  deposits and rebalances require a ready oracle; the exemption clears only when one of those paths
  runs with a ready oracle, so swaps alone do not clear it. Oracle failure still cannot block a
  withdrawal.
- The hosted app and demo video are not published yet. The contracts are on a testnet.
- No partner SDK, adapter, route, or partner-specific callback exists.
- Rudder has not been audited. The tests and artifacts are local checks, not a security review.


## Prior art

| Neighbor | Bounded mechanism | Rudder contrast |
| --- | --- | --- |
| Invariant | tick bounds and minimum range width | per-vault mandate adds centre shift, interval, TWAP distance, price impact, and delayed loosening  |
| CoPool Hook | token selection, balances, and pooled liquidity | per-depositor hold-basis fees and share-based exits are in the code and tests  |
| TickRangeHook | tick lower and upper bounds | width, shift, interval, TWAP distance, and price impact checks  |
| M0 Tick Range Hook | tick lower and upper bounds | width, shift, interval, TWAP distance, and price impact checks  |
| CuratedLP | tick ordering, spacing, interval, fee cap, and delegation bounds | hold-basis fees and a flow-invariant alpha ranking  |
| Sentinel v4 | oracle deviation, yield thresholds, and automation width fallback | bounds tied to a per-vault mandate with delayed loosening  |
| Ghostbot | ticks, cooldown, fee change, and signal freshness | performance evaluated per depositor against a hold basket  |

The table is drawn from the searched-set comparison in [`docs/prior-art.md`](/docs/prior-art/). That
file states the search scope and what the comparison does not claim. The searched set is not the
whole ecosystem, and the comparison is not a priority judgment.

## Repository layout

| Path | Contents |
| --- | --- |
| `contracts/src` | Five contracts and four libraries |
| `contracts/test` | 31 suites, 204 test functions, shared bases |
| `contracts/script` | Deploy, seed, activity, migration, and verification scripts |
| `frontend` | Next.js app, generated ABIs, docs rendering, unit and Playwright tests |
| `evidence` | JSON measurements, mutation table, reproduction notes |
| `docs` | Architecture, mandate, claims, evidence, threat model, ADRs, limits |
| `scripts` | README, claim, deployment, and evidence checks |

## Documentation

- [`docs/ARCHITECTURE.md`](/docs/architecture/) — components and invariants
- [`docs/MANDATE.md`](/docs/mandate/) — scope and exclusions
- [`docs/CLAIMS.md`](/docs/claims/) — claims linked to artifacts and commands
- [`docs/EVIDENCE.md`](/docs/evidence/) — artifact reproduction
- [`docs/THREAT_MODEL.md`](/docs/threat_model/) — attacks, defenses, tests, and mutants
- [`docs/DEPLOYMENTS.md`](/docs/deployments/) — deployment state and checks
- [`docs/CHANGELOG.md`](/docs/changelog/) — dated changes since the first evidence layer
- [`docs/DEMO.md`](/docs/demo/) — reviewer walkthrough
- [`docs/VIDEO.md`](/docs/video/) — demo video outline
- [`docs/KNOWN_LIMITATIONS.md`](/docs/known_limitations/) — boundaries and open work
- [`docs/OPEN_QUESTIONS.md`](/docs/open_questions/) — deliberate open items
- [`docs/prior-art.md`](/docs/prior-art/) — searched-set comparison
- [`docs/adr`](https://github.com/Sendi0011/Rudder/raw/main/docs/adr) — architecture and protocol decisions

## Hookathon

Rudder uses a Uniswap v4 hook as the enforcement point for curated liquidity. `VaultFactory` pins the
hook so every vault shares the same gating and price source
([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/VaultFactory.sol)).

Originality: this is bounded curator delegation, not a claim of priority. Each vault publishes a
seven-field envelope; the vault enforces it on every rebalance and the hook independently rechecks
range width, alignment, TWAP distance and interval on liquidity adds. Tightening is instant and
loosening waits 24 hours. Fees are charged only against each depositor's hold basket, alpha ranks
return against holding rather than size, and an unhealthy oracle cannot block an exit.

The reviewer walkthrough is in [`docs/DEMO.md`](/docs/demo/): register a bounded strategy, create a
vault, deposit, swap to prime the TWAP, rebalance inside and outside the envelope, reject a
manipulated deposit, withdraw through a stale oracle, rank strategies, and migrate in one
transaction.

## Partner integrations

No partner integrations.  Rudder uses the standard v4 PoolManager and
OpenZeppelin primitives ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src), [source](https://github.com/Sendi0011/Rudder/raw/main/foundry.toml)).

## Credits

Credits: the Uniswap v3 cumulative-price oracle design, the Atrium Academy UHI Hook Directory
dataset, and the Uniswap hooklist dataset ([source](/docs/prior-art/)).

---

Rendered from commit ref main · [View source](https://github.com/Sendi0011/Rudder/blob/main/README.md)
