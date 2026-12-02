# Changelog

All notable changes to Rudder are recorded here. Rudder has not cut a tagged release yet.
Entries are grouped by the date they landed on `main`.

## Unreleased

### 2026-12-02

#### Changed
- Published the `2026-12-01` Unichain Sepolia redeploy from the hardened build, including the new
  hook, registry, factory, vault implementation, migrator, tokens, vaults, and router in
  [`contracts/deployments.json`](https://github.com/Sendi0011/Rudder/raw/main/contracts/deployments.json) and [`contracts/seed.json`](https://github.com/Sendi0011/Rudder/raw/main/contracts/seed.json).
- Synced the frontend documentation, deployment data, seed data, and recorded read-only snapshot to
  the redeployed addresses.
- Regenerated the typed frontend ABIs from the current Foundry artifacts.
- Rewrote the README around enforceable rules and linked the deployment, evidence, implementation,
  and claim records from each section.
- Added the full contract-test inventory to the README: 204 functions across 31 suites, the eight fuzz
  tests, the ten stateful invariants, the 38 killed mutants, the invariant run counters, the seeded
  tier table, and the protocol constants.

#### Fixed
- Deployment now skips CREATE2 salts whose mined address already has code, so a redeploy cannot
  collide with an occupied hook address.
- Docs sync keeps the README title when the page uses an HTML hero heading instead of a Markdown H1.
- The deployment verifier now accepts the README's generated `## Deployed contracts` table and
  3-column address rows.
- The README deployment table, live-proof links, and verification instructions now match the current
  broadcast.

### 2026-12-01

#### Added
- **Global price-impact ceiling.** Deposits, the rebalance pre-check, the vault's own swap, and the
  post-swap re-check all use the tighter of the strategy envelope and
  `PROTOCOL_MAX_PRICE_IMPACT_BPS = 50`; a `10_000` bps envelope cannot widen the accepted deviation.
- Seeded strategies now use `maxPriceImpactBps = 50` for all three tiers.
- CI checks the generated deployment table and the threat-model rows against their sources.

#### Changed
- Aligned the evidence pages with the recorded deployment and the global ceiling.
- Added regression tests and evidence for the tighter rebalance pre-check and post-swap check.

### 2026-11-30

#### Added
- Redesigned the frontend homepage and added the theme system.

### 2026-11-29

#### Added
- Curator setup and strategy controls.
- Rebuilt vault creation, deposit, and withdrawal flows.
- Protocol state, strategy activity, and public data views.
- Frontend formatting parity coverage for the contract-facing surface.

### 2026-11-28

#### Added
- Shared frontend UI and contract-data layer.
- Typed ABIs generated from Foundry artifacts and an ABI-to-interface coverage map.
- Frontend lint and unit-test tooling.
- Rendered documentation presentation in the app.

### 2026-11-26

#### Fixed
- Frontend simplification and route cleanup.
- Revert data is now rendered as text instead of raw bytes.

### 2026-11-25

#### Added
- Full frontend protocol interface: app shell and design tokens, typed ABIs for chain `1301`,
  alpha-only curator list and strategy detail, corridor chart, deposit/withdraw drawer, positions and
  migration panel, curator console, live simulation proof, evidence page, rendered docs, protocol
  flow page, and judge path with snapshot fallback.
- Frontend end-to-end checks and CI, including Playwright on Ubuntu 22.04 and contract builds before
  frontend checks.
- `VaultMigrator` deployment and wiring.

#### Fixed
- Stabilized the invariant suite with bounded handler actions, guaranteed setup actions, and
  restricted fuzz targets.

### 2026-11-24

#### Added
- Deployment verification phase for the broadcast stack.
- Recorded the first Unichain Sepolia deployment and its transaction hashes.

#### Fixed
- Fork lifecycle tests now seed liquidity before external swaps, use a funded trader, and register
  the strategy as the curator.

### 2026-11-23

#### Changed
- Broadcast scripts require explicit signer flags instead of relying on ambient defaults.

### 2026-11-22

#### Added
- **Daily NAV-loss budget.** Envelopes carry `maxDailyNavLossBps`; the vault tracks a continuously
  refilling loss bucket and blocks rebalance costs that exceed the remaining daily capacity.
- Regression mutants and recorded evidence for the budget capacity, refill, rounding, and validation
  checks.
- ADR-004 records the daily-loss-budget design and the trade-off when an envelope is tightened below
  the already-spent bucket.

#### Changed
- Seeded budget tiers and evidence now report curator results in hundredths of a basis point.
- Placebo samples default to thirty curators per cell while keeping the default run bounded.

#### Fixed
- The NAV-loss floor is capped so it cannot exceed the daily budget.
- The oracle fee guard was retargeted to the current fee path.

### 2026-11-21

#### Added
- Scoped claim matrix linking claims to code, tests, artifacts, commands, and limits.
- `pokeAlpha()` so anyone can accrue alpha and rebase when the oracle is ready without changing
  shares or payouts.
- Bounded worst-case rebalance-loss tests and 24-hour loss-bound evidence.
- Placebo rebalance-outcome measurement and a wider placebo sample.

#### Changed
- Documented the cost of the envelope and scoped curator authority.
- Hardened the deployment verifier and switched the CREATE2 deployment script to raw proxy calldata.

#### Fixed
- Killed five guard mutation survivors and added call-site mutation coverage.
- Avoided same-timestamp churn rebalances in tests.
- Isolated vault guard tests.
- Raised the test gas limit for the expanded evidence suite.

### 2026-11-20

#### Added
- Scoped claims and check documentation.
- Reproducible prior-art dataset search.
- Rebalance alpha-cost measurement and evidence.
- Worst-case envelope behavior tests.

#### Fixed
- Rebalance costs are now charged to alpha.
- Evidence artifact writes are gated.
- The deploy script uses the canonical CREATE2 proxy directly.

### 2026-11-19

#### Added
- Evidence layer merge with mutation results.
- Hookathon README sections.
- README figure checks in CI.

#### Changed
- Prior-art comparison now cites code evidence instead of copying dataset prose.

### 2026-11-18

#### Added
- Mutation-testing harness with isolated source copies and recorded killed mutants.
- Guard notes from the review pass.
- Measured operating numbers and invariant run logging.
- Bounded invariant handler actions.
- Oracle-independent withdrawal coverage.

#### Fixed
- Withdrawals no longer depend on a successful oracle consult.
- Activity scripts seed liquidity before swapping and bound swaps to the seeded ranges.
- Local setup and operating order were corrected.

---

Rendered from commit ref main · [View source](https://github.com/Sendi0011/Rudder/blob/main/docs/CHANGELOG.md)
