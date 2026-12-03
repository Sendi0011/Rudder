# Threat Model: Rudder

Bounded-delegation hook plus vaults for curated liquidity on Uniswap v4. Every row below names a
local regression test and a mutation recorded in [`evidence/mutation.md`](https://github.com/Sendi0011/Rudder/blob/main/evidence/mutation.md).
A row proves the listed mutant is killed in the local suite; it does not claim an audit.

## Assets

- LP principal and accrued fees held by each curator vault.
- Curator's ability to steer ranges, not custody.
- Integrity of the TWAP used for NAV, fee accrual, and envelope checks.
- Integrity of the alpha-versus-hold ranking.

## Trust boundaries

- [`RudderHook`](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol) gates liquidity changes and serves the TWAP.
- [`StrategyRegistry`](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol) stores envelopes and curator identity.
- `PoolManager` is external and trusted for swap and liquidity execution.
- Curator is untrusted by default: bounded by `Envelope`, never holds withdrawal rights.
- Owner can set factory bindings once and pause adds; pause never blocks withdrawals.

## Attack and defense
| Attack | Defense | Proving test | Mutant |
| --- | --- | --- | --- |
| Rebalance sets a range wider than the envelope | Vault range-width check reverts before the pool call ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RevertOnRangeWidth` | `vault_range_width_call` |
| Rebalance asks the hook for a misaligned range | Hook checks tick spacing against the pool ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol)) | `test_HookRejectsMisalignedRangeFromBuggyVault` | `tick_spacing` |
| Curator moves the range centre beyond the envelope | Vault centre-shift check reverts ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RevertOnCenterShift` | `vault_center_shift_call` |
| Curator rebalances before the published interval | Vault interval check reverts ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RevertOnInterval` | `vault_interval_call` |
| Rebalance ignores the pre-swap price-impact limit | Vault pre-swap check reverts ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RevertOnPriceImpact` | `vault_price_impact_pre_call` |
| Swap crosses the post-swap price limit | Vault stops at the limit and leaves residual ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RebalanceStopsAtPriceLimitAndLeavesResidual` | `vault_price_impact_post_call` |
| Rebalance charges NAV loss beyond the envelope | Vault NAV-loss check reverts ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RevertOnNavLoss` | `vault_nav_loss_call` |
| Rebalance centres the range too far from the TWAP | Vault TWAP-distance check reverts ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RebalanceRejectedWhenCenterTooFarFromTwap` | `vault_twap_distance_call` |
| Foreign address calls hook liquidity callbacks | Hook gate accepts factory-created vaults only ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol)) | `test_NonFactoryAddressRejectedByHookGate` | `is_vault_gate` |
| Deposit uses manipulated spot against TWAP | Vault applies the capped deviation guard ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol), [evidence](https://github.com/Sendi0011/Rudder/raw/main/evidence/deposit_guard.json)) | `test_DepositRejectedWhenSpotDeviatesFromTwap` | `deposit_deviation_guard` |
| Curator removes the protocol spot-deviation cap | Vault applies the protocol cap ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_DepositRejectedAboveProtocolCap` | `protocol_price_impact_cap` |
| Curator widens the rebalance swap cap beyond the protocol ceiling | Swap limit uses the tighter cap ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RebalanceStopsAtPriceLimitAndLeavesResidual` | `swap_protocol_price_impact_cap` |
| Curator widens the pre-rebalance cap beyond the protocol ceiling | Pre-swap check uses the tighter cap ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RebalanceRejectsDeviatedSpotAboveProtocolCap` | `rebalance_pre_protocol_price_impact_cap` |
| Curator widens the post-rebalance cap beyond the protocol ceiling | Source-level cap check keeps the post-swap re-check on the tighter cap ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_RebalancePriceImpactCapsUseProtocolCeiling` | `rebalance_post_protocol_price_impact_cap` |
| Bad oracle state blocks an LP exit | Withdrawal pays pro rata without fewer than two samples ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_WithdrawWithFewerThanTwoSamplesPaysProRata` | `withdraw_oracle_gate` |
| Stale oracle charges a curator fee | Fee is zero when the oracle is not ready ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_WithdrawZeroFeeWhenOracleStale` | `fee_when_oracle_not_ready` |
| Curator loosens an envelope field without a check | Tightening rejects any looser field ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)) | `test_TightenRevertsWhenAnyFieldLooser` | `tighten_envelope` |
| Alpha checkpoint moves funds | `pokeAlpha()` accrues without a token flow ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_PokeAlphaAccruesWithoutFlow` | `poke_alpha_removes_accrue` |
| Rebalance bypasses the daily loss bucket | Vault refuses a charged rebalance above capacity ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_ExhaustedBucketBlocksWithSpecificError` | `bucket_check_removed` |
| Leaderboard read grows without bound | Registry caps the page size ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)) | `test_LeaderboardPageIsBounded` | `leaderboard_page_cap_value` |
| Checkpoint history grows without bound | Registry writes into a fixed ring ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)) | `test_AlphaHistoryBoundedByRingBuffer` | `registry_checkpoint_interval_boundary` |
| Registry failure blocks an LP exit | Withdrawal reports alpha best-effort and pays pro rata ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_WithdrawWithRegistryRevertPaysProRata` | `registry_failure_exit_independence` |
| Swapper records multiple TWAP samples in one timestamp | Hook keeps one sample per timestamp ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol)) | `test_OneSamplePerBlock` | `oracle_one_sample_per_timestamp` |
| Transfer moves a depositor's hold basket with the shares | Cost basis transfers with shares ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_TransferMovesCostBasis` | `hold_basket_on_transfer` |
| Loosen queue skips daily-budget validation | Queue validates the proposed budget ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)) | `test_QueuedLoosenRejectsInvalidDailyBudget` | `registry_budget_validation_skipped` |
| Tightening treats a smaller daily budget as looser | Comparator reads smaller budget as tighter ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)) | `test_IsTighterTreatsSmallerBudgetAsTighter` | `is_tighter_ignores_budget` |
| Daily bucket refills too quickly | Refill uses the daily rate and rounds cost up ([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)) | `test_BucketRefillsAtDailyRateAndRoundsUpCost` | `bucket_refill_doubled` |

## How this maps to the judging criteria

| Criterion | Where to look | Limit of the evidence |
| --- | --- | --- |
| Problem and solution | [README problem framing](/docs/index/), [prior-art comparison](/docs/prior-art/), [demo script](/docs/demo/) | Written comparison, not user research |
| Technical execution | [Attack and defense](#attack-and-defense), [`evidence/mutation.md`](https://github.com/Sendi0011/Rudder/blob/main/evidence/mutation.md), [`docs/CLAIMS.md`](/docs/claims/) | Local mutants and tests, not an audit |
| v4 hook use | [`RudderHook`](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderHook.sol), [mutant-killed hook gate](https://github.com/Sendi0011/Rudder/blob/main/evidence/mutation.md), [deployed hook](/docs/deployments/) | Testnet deployment |
| User path | [local run](/docs/index/#run-it-locally), [`/proof` simulation](https://github.com/Sendi0011/Rudder/tree/main/frontend/src/app/proof), [video outline](/docs/video/) | Simulations send no transaction |
| Real-world operation | [broadcast hashes](/docs/deployments/#transaction-hashes), [verification log](/docs/deployments/#verification-log), [recorded fork result](/docs/deployments/#checks-before-broadcast) | Testnet only |
| Partners | [Partner integrations](/docs/index/#partner-integrations) | None claimed |

No score is assigned here. The table points to records a reviewer can run or read.

## Known limitations

See [`KNOWN_LIMITATIONS.md`](/docs/known_limitations/) for the maintained list. The main boundaries are:
the hold benchmark overstates skill, the NAV-loss bound and daily bucket are rebalance-accounting
guards rather than market drawdown protection, the vault's deposit and rebalance paths use the
tighter of the curator's limit and the `50` bps protocol cap while external swappers are not capped
([source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/libraries/EnvelopeLib.sol), [source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/RudderVault.sol)),
the leaderboard is size-blind, there is no high-water mark, the contracts are on a testnet, and there
is no third-party audit.

## Static analysis

`slither` was not available in the development environment, so no automated static-analysis results
are claimed. We do not report tooling findings we did not run.

---

Rendered from commit ref main · [View source](https://github.com/Sendi0011/Rudder/blob/main/docs/THREAT_MODEL.md)
