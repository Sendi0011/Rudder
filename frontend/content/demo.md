# Demo

A ~3-minute walkthrough for reviewers running the app locally. The recorded video uses the
simulation-only path in [`VIDEO.md`](/docs/video/); do not broadcast during capture.

## Setup

- Deploy the stack (or use the recorded Unichain Sepolia deployment): `StrategyRegistry`,
  `RudderVault` implementation, `VaultFactory`, and the mined `RudderHook`.
- Show `contracts/deployments.json` and the hook address whose low bits encode
  `beforeAddLiquidity | beforeSwap`.

## Script

1. **Register a strategy** as a curator with a visible `Envelope` (bounds on range width, centre
   shift, interval, price impact, NAV loss, distance from the TWAP).
2. **Create a vault** for an initialized pool; show that the factory pins the hook and refuses an
   uninitialized pool or a foreign hook.
3. **Deposit** — mine a position and show the first-depositor bootstrap behaviour. The initial
   deposit and range-set waive the oracle gate and set a one-way exemption.
4. **Swap** the pool to make the TWAP live; show `hook.isOracleReady(key) == true`. The exemption
   clears only when a later deposit or rebalance runs with a ready oracle, so swaps alone do not
   clear it.
5. **Rebalance** inside the envelope, then attempt an out-of-bounds rebalance and show the specific
   `EnvelopeLib` revert — the curator is bounded on-chain.
6. **Manipulate** the spot in a single block and show the pre-swap oracle and deposit deviation
   guard rejecting the manipulated deposit.
7. **Withdraw** — show pro-rata payout, the crystallized performance fee on gain only, and that a
   stale oracle yields zero fee without blocking the withdrawal.
8. **Rank** strategies by per-interval alpha and show that AUM/volume never feed the ranking.
9. **Migrate** an LP between two vaults of the same pool in a single transaction.

## Talking points

- The curator steers but never custodies: it has no withdrawal rights.
- Every promise is enforced by a revert, not by convention — bounds, pause, fees, gating.
- The oracle is built from pre-swap samples, so a swapper cannot choose the price it is recorded at.

---

Rendered from commit ref main · [View source](https://github.com/Sendi0011/Rudder/blob/main/docs/DEMO.md)
