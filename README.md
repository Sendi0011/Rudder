# Rudder

Trust the rules, not the manager.

Curated liquidity delegates range choices. Rudder lets a curator steer while keeping the delegation bounded on-chain and the exit independent of the oracle.

Live app: URL not added. · Demo video: URL not added; outline in [`docs/VIDEO.md`](docs/VIDEO.md). · [Contracts](#deployed-contracts) · [Docs](docs/CLAIMS.md)

## What no curator can do

- Spend more than `1000` bps of daily budget on rebalance-induced NAV loss at the TWAP; `PROTOCOL_MAX_DAILY_NAV_LOSS_BPS` is enforced in the vault ([source](contracts/src/libraries/EnvelopeLib.sol)).
- Accept more than `500` bps of rebalance-induced NAV loss at the TWAP in one rebalance; `PROTOCOL_MAX_NAV_LOSS_BPS` is enforced in the vault ([source](contracts/src/libraries/EnvelopeLib.sol)).
- Loosen any published bound sooner than `24 hours`; `LOOSEN_DELAY` is enforced in the registry ([source](contracts/src/StrategyRegistry.sol)).
- Gate an LP withdrawal on the oracle, a registry call, or a curator signature; withdrawals read vault state and pay pro rata ([source](contracts/src/RudderVault.sol), [test](contracts/test/WithdrawIndependence.t.sol)). <!-- claim:RUD-001 -->
- Move liquidity past the published envelope; range, interval, centre, TWAP distance, price impact, NAV loss, and daily budget are checked in the vault and the hook ([source](contracts/src/RudderVault.sol), [source](contracts/src/RudderHook.sol)). <!-- claim:RUD-002 -->
- Change shares or payouts by calling `pokeAlpha()`; a checkpoint accrues alpha without a token flow and leaves state unchanged when the oracle is stale ([source](contracts/src/RudderVault.sol), [test](contracts/test/PokeAlpha.t.sol)). <!-- claim:RUD-031 -->

## Proof

| Check | Source | What it shows |
| --- | --- | --- |
| Mutation results | [`evidence/mutation.md`](evidence/mutation.md) | Each listed mutant is paired with a regression test. |
| Stateful invariants | [`evidence/invariant_runs.json`](evidence/invariant_runs.json), [`contracts/test/Invariants.t.sol`](contracts/test/Invariants.t.sol), [`contracts/test/VaultInvariants.t.sol`](contracts/test/VaultInvariants.t.sol) | Recorded runs over trades, deposits, withdrawals, registrations, range changes, time, and settlement. |
| Daily loss bound | [`evidence/worst_case_loss.json`](evidence/worst_case_loss.json) | Observed rebalance-induced NAV loss stays within each daily budget in a local scenario. |
| Claim map | [`docs/CLAIMS.md`](docs/CLAIMS.md) | Each claim names a code scope, a test, an artifact, a command, and a limit. |
| Fork proof | [`contracts/test/Fork.t.sol`](contracts/test/Fork.t.sol), [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md) | Recorded fork lifecycle result and the live deployment record. <!-- claim:RUD-014 --> |
| v4 checks | [`contracts/src/RudderHook.sol`](contracts/src/RudderHook.sol), [`evidence/mutation.md`](evidence/mutation.md) | Hook-gated adds, pre-swap sampling, and direct `PoolManager.unlock` use. <!-- claim:RUD-016 --> <!-- claim:RUD-017 --> <!-- claim:RUD-018 --> |

## Try it in two minutes

Open `/try/` on the live app URL when hosted. Connect a wallet on Unichain Sepolia (chain `1301`, [source](contracts/deployments.json)), mint test tokens, deposit, inspect the share preview, withdraw, and follow the transaction links. A read-only snapshot replays recorded data when the RPC fails. Local commands do not broadcast or deploy; only explicit `forge script --broadcast` commands do ([source](scripts/check-docs.sh)). <!-- claim:RUD-019 -->

## How it works

1. A curator registers a strategy with an `Envelope` in the registry.
2. The factory creates one vault for that strategy and pins one v4 hook.
3. An LP deposits token0 and token1 and receives shares.
4. The curator proposes a range; the vault checks it against the envelope.
5. The hook gates liquidity changes and records pre-swap ticks into a TWAP ring ([source](contracts/src/RudderHook.sol)). <!-- claim:RUD-003 -->
6. Performance fees are charged on positive value above hold, capped, and crystallized at withdrawal ([source](contracts/src/libraries/NAVMath.sol)). <!-- claim:RUD-004 -->
7. Alpha compares vault return with holding the deposited assets; AUM and volume do not enter the score ([source](contracts/src/StrategyRegistry.sol)). <!-- claim:RUD-005 -->

```mermaid
flowchart LR
    LP[LP deposit] --> V[Vault shares]
    C[Curator range] --> E[Envelope checks in vault]
    E --> P[v4 PoolManager]
    P --> H[RudderHook pre-swap tick sample]
    H --> T[TWAP ring]
    T --> E
    T --> N[NAV, fees, alpha versus hold]
    V --> W[Withdrawal]
    W --> N
```

## Compare the choices

| Choice | Passive LP | Trusting a manager | Rudder |
| --- | --- | --- | --- |
| Range control | Fixed after deposit | Manager chooses range | Curator proposes range |
| Published bounds | Pool fee tier only | Depends on the manager | Envelope stored on-chain |
| Exit path | Withdraw LP position | Depends on the vault | Pro-rata withdrawal without oracle gate |
| Fee basis | Swap fees | Depends on the manager | Positive value above hold |
| Track record | Position value | Self-reported or external | On-chain alpha versus hold |
| Price guard | Spot price at action | Depends on the manager | TWAP checks and capped spot deviation |

The searched-set comparison records neighbors that bound ticks or delegate management; Rudder adds a per-vault mandate, delayed loosening, hold-basis fees, and flow-invariant alpha ([source](docs/prior-art.md)). Limits of that comparison are recorded in the same file.

## Known limits

- Every spot-versus-TWAP guard (deposit, rebalance pre-check, vault swap, and post-swap re-check) uses the tighter of the curator's price-impact limit and the `50` bps protocol cap; a `10_000` bps envelope cannot loosen it ([source](contracts/src/RudderVault.sol), [test](contracts/test/RebalanceSwap.t.sol), [evidence](evidence/rebalance_bounds.json)). <!-- claim:RUD-033 -->
- The leaderboard is size-blind because alpha is a dimensionless return; a single-LP vault can be used to shape a rank ([source](contracts/src/StrategyRegistry.sol), [test](contracts/test/Registry.t.sol)).
- Deposits are priced at the TWAP. A local guard case measured spot `109` bps away from the TWAP before reverting ([evidence](evidence/deposit_guard.json)).
- Performance fees are zero when the oracle is stale, and there is no high-water mark in the fee path ([source](contracts/src/RudderVault.sol), [test](contracts/test/Lifecycle.t.sol)).
- The hold benchmark overstates skill: any return above holding the deposited assets counts, including passive LP yield and market direction ([source](docs/KNOWN_LIMITATIONS.md)).
- Rudder has not been audited ([source](docs/KNOWN_LIMITATIONS.md)). <!-- claim:RUD-028 -->
- The deployed contracts are on Unichain Sepolia, a testnet ([source](contracts/deployments.json)).

## Deployed contracts

The table below is generated from [`contracts/deployments.json`](contracts/deployments.json) by [`scripts/render-deployments.py`](scripts/render-deployments.py) and checked by [`scripts/check-docs.sh`](scripts/check-docs.sh).

<!-- BEGIN GENERATED DEPLOYMENTS -->
| Contract | Address | Explorer |
| --- | --- | --- |
| PoolManager | `0x00B036B58a818B1BC34d502D3fE730Db729e62AC` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x00b036b58a818b1bc34d502d3fe730db729e62ac) |
| RudderHook | `0x19e5C142eF99698474E51E0CBcDFF768816c8880` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x19e5c142ef99698474e51e0cbcdff768816c8880) |
| StrategyRegistry | `0x5C0638eaff9F0288a5FCe0589739f90f8E81D2f3` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x5c0638eaff9f0288a5fce0589739f90f8e81d2f3) |
| VaultFactory | `0xef7e8C81a7B5c23D70390B481f30524b9C98cC0b` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xef7e8c81a7b5c23d70390b481f30524b9c98cc0b) |
| RudderVault implementation | `0x8A4e537889725c4A90F652657a9911B07D85FCb1` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x8a4e537889725c4a90f652657a9911b07d85fcb1) |
| VaultMigrator | `0xD8bd8901d773F877b99d9e062435fA86C9eb2b91` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xd8bd8901d773f877b99d9e062435fa86c9eb2b91) |
<!-- END GENERATED DEPLOYMENTS -->

## Live proof

Transaction links are recorded in [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md).

- Deploy: [StrategyRegistry](https://sepolia.uniscan.xyz/tx/0x2dfb7181481d32e04d2ad2483e586c461308b725fe4fe8c4145ec21aac296a8c), [RudderHook](https://sepolia.uniscan.xyz/tx/0x74fcb22b2db7855657773836904c4d1792eac59698ffe70ec9e7f3133ef2db59), [VaultFactory](https://sepolia.uniscan.xyz/tx/0x2c9760e1427c3e7099a08cbfba6245961a318b6a5b730d00216825daf519d006), [hook factory binding](https://sepolia.uniscan.xyz/tx/0x66648e2b8021f89c0b87272ed0050a668), [registry factory binding](https://sepolia.uniscan.xyz/tx/0xc8e822588bfd37eb0624365fb4d1d395f2359d8dabc040571280d4d4cb4adb2d), [VaultMigrator](https://sepolia.uniscan.xyz/tx/0xff07230c4624527237a193aaa7f8496f3a3fddbab734014e198f72e0c86933fb).
- Seed: [pool initialize](https://sepolia.uniscan.xyz/tx/0x2ffe97d7b3641bd44165bbcc67cf484b0ba52236a94dc509b2a85db368de258d), [strategy 0 registration](https://sepolia.uniscan.xyz/tx/0x3dd7ed6f5ac4370c732482a849ea030b135d604ff166592191e36cbaad4fdb89), [vault0 creation](https://sepolia.uniscan.xyz/tx/0x0e07e59750884f0cba55e25b91227ee0b0a6f9764d70cca1d534bdf53d679917), [vault0 deposit](https://sepolia.uniscan.xyz/tx/0xa9feccafc21d02afa103b24188c16be82126697ec3cdc9266ceac6d3d5d216e8).
- Activity: [token0 approval](https://sepolia.uniscan.xyz/tx/0xf5c68d6d5203e48121d2bf8aaa5f0425d94976de43770ff80e5a560586e15fe2), [token1 approval](https://sepolia.uniscan.xyz/tx/0x1f8e2e3b302dee1a52f97917a5c73a4cf42109f02cd2975bfbda23b66db3bb41), [swap](https://sepolia.uniscan.xyz/tx/0x8a51ba866954f926170103665f8fdcdd8f3a9e7dfcf6ca6cb8f830eacfa2ae81).

## Evidence

### Placebo curator sample

The local synthetic-path sample found no skill edge for the simple reactive strategy: the reactive mean was `-1961` hundredths of a bps against a placebo mean of `-939` hundredths of a bps over `180` placebo samples ([evidence](evidence/placebo_curators.json)). <!-- claim:RUD-030 --> These are local paths with fixed seeds, not live performance.

## Numbers

Local measurements from `FOUNDRY_PROFILE=ci forge test --match-contract EvidenceTest`.

- Oracle lookup gas: **9,583** early and **17,316** at capacity; the ring holds **2,048** observations,
  the TWAP window is **1,800** seconds, and the freshness bound is **3,600** seconds
  ([`evidence/oracle_gas.json`](evidence/oracle_gas.json)). <!-- claim:RUD-007 -->
- TWAP step response: spot moved from tick **-1** to **817** while the **1,800**\-second TWAP read
  **135** after **30** observations, a **682**\-tick gap from spot and **67** bps sqrt-price deviation
  ([`evidence/twap_accuracy.json`](evidence/twap_accuracy.json)). <!-- claim:RUD-008 -->
- Rebalance mandate: width **600** ticks, centre shift **0** ticks, elapsed **20** seconds since the
  prior rebalance, and NAV change **-5** bps ([`evidence/rebalance_bounds.json`](evidence/rebalance_bounds.json)). <!-- claim:RUD-009 -->
- Deposit guard: manipulated spot deviated **109** bps against a **50** bps envelope cap and **50** bps
  protocol cap before `SpotTwapDeviation` ([`evidence/deposit_guard.json`](evidence/deposit_guard.json)). <!-- claim:RUD-010 -->
- Ranking invariance: vaults at different sizes accrued the same alpha delta of **2,499,874,729,099,975**
  with **0** bps relative difference; mid-window deposit and withdrawal each changed alpha by **0**
  ([`evidence/flow_invariance.json`](evidence/flow_invariance.json)). <!-- claim:RUD-011 -->
- Rebalance cost: NAV fell **15** bps and alpha fell **15** bps; the hold basket stayed unchanged
  ([`evidence/rebalance_alpha_cost.json`](evidence/rebalance_alpha_cost.json)). <!-- claim:RUD-012 -->
- Churn ranking: across **3** rebalances the ranking gap was **200** bps against **249** bps summed cost
  ([`evidence/churner_alpha.json`](evidence/churner_alpha.json)). <!-- claim:RUD-013 -->
- Daily budget: over an **86,400**\-second horizon, the conservative tier pairs a **50** bps NAV-loss
  floor and a **3,600**\-second interval with a **200** bps budget, **200** bps bound, **198** bps observed
  across **16** rebalances; balanced uses **100** bps, **1,800** seconds, **500** bps, **500** bps,
  **495** bps and **33**; aggressive uses **200** bps, **600** seconds, **1,000** bps, **1,000** bps,
  **983** bps and **89**
  ([`evidence/worst_case_loss.json`](evidence/worst_case_loss.json)). <!-- claim:RUD-029 --> <!-- claim:RUD-032 -->

## Build and test

Requires [Foundry](https://book.getfoundry.sh/) and initialized submodules.

```sh
git clone --recurse-submodules https://github.com/Sendi0011/Rudder.git && cd Rudder
forge fmt --check
forge build --via-ir
forge test --via-ir
```

`via-ir` is required because the default pipeline reports "Stack too deep" in `RudderVault.withdraw`. A faster CI profile is available via `FOUNDRY_PROFILE=ci` ([source](foundry.toml)). <!-- claim:RUD-006 -->

The fork lifecycle test runs only when an RPC is configured:

```sh
UNICHAIN_SEPOLIA_RPC_URL=<rpc> forge test --match-contract ForkLifecycleTest -vvv
```

## Hookathon

Rudder uses a Uniswap v4 hook as the enforcement point for curated liquidity. The hook address is mined for its permission bits, and `VaultFactory` pins that address so every vault shares the same gating and price source ([source](contracts/src/VaultFactory.sol)). <!-- claim:RUD-015 -->

The reviewer walkthrough is in [`docs/DEMO.md`](docs/DEMO.md): register a bounded strategy, create a vault, deposit, swap to prime the TWAP, rebalance inside and outside the envelope, reject a manipulated deposit, withdraw through a stale oracle, rank strategies, and migrate in one transaction.

## Partner integrations

No partner integrations. <!-- claim:RUD-020 --> Rudder uses the standard v4 PoolManager and OpenZeppelin primitives ([source](contracts/src), [source](foundry.toml)).

## Credits

Credits: the Uniswap v3 cumulative-price oracle design, the Atrium Academy UHI Hook Directory dataset, and the Uniswap hooklist dataset ([source](docs/prior-art.md)).

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — components and invariants
- [`docs/MANDATE.md`](docs/MANDATE.md) — scope and exclusions
- [`docs/CLAIMS.md`](docs/CLAIMS.md) — claims linked to artifacts and commands
- [`docs/EVIDENCE.md`](docs/EVIDENCE.md) — artifact reproduction
- [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md) — deployment state and checks
- [`docs/DEMO.md`](docs/DEMO.md) — reviewer walkthrough
- [`docs/VIDEO.md`](docs/VIDEO.md) — demo video outline
- [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) — attacks, defenses, tests, and mutants
- [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md) — boundaries and open work
- [`docs/prior-art.md`](docs/prior-art.md) — searched-set comparison
- [`docs/adr`](docs/adr) — architecture and protocol decisions

## Prior art

| Neighbor | Bounded mechanism | Rudder contrast |
| --- | --- | --- |
| Invariant | tick bounds and minimum range width | per-vault mandate adds centre shift, interval, TWAP distance, price impact, and delayed loosening <!-- claim:RUD-021 --> |
| CoPool Hook | token selection, balances, and pooled liquidity | per-depositor hold-basis fees and share-based exits are in the code and tests <!-- claim:RUD-022 --> |
| TickRangeHook | tick lower and upper bounds | width, shift, interval, TWAP distance, and price impact checks <!-- claim:RUD-023 --> |
| M0 Tick Range Hook | tick lower and upper bounds | width, shift, interval, TWAP distance, and price impact checks <!-- claim:RUD-024 --> |
| CuratedLP | tick ordering, spacing, interval, fee cap, and delegation bounds | hold-basis fees and a flow-invariant alpha ranking <!-- claim:RUD-025 --> |
| Sentinel v4 | oracle deviation, yield thresholds, and automation width fallback | bounds tied to a per-vault mandate with delayed loosening <!-- claim:RUD-026 --> |
| Ghostbot | ticks, cooldown, fee change, and signal freshness | performance evaluated per depositor against a hold basket <!-- claim:RUD-027 --> |

The table is drawn from the searched-set comparison in [`docs/prior-art.md`](docs/prior-art.md). That file states the search scope and what the comparison does not claim.
