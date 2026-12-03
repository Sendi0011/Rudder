# Demo video outline

Target runtime: 4:55. The segment budget below adds to 4:55. Record in your own voice. No text-to-speech, voice cloning or synthetic narration.

Published: URL not added. Add the hosted video URL here once uploaded.

## Originality statement

Use this short version in the submission form and the first minute:

> Rudder is a Uniswap v4 vault system for bounded curator delegation. Each vault's LP behavior is constrained by a registry-published envelope, enforced by the vault and independently re-checked by the hook. Depositors keep share-based custody, pay performance fees only against their own hold basket, and can exit even when the oracle or registry is unhealthy.

Use this 60-second spoken version as the opening script:

> Most curated-liquidity projects ask who should manage your position. Rudder asks how much power any manager should have. Each strategy publishes seven limits on-chain, and the vault checks them on every rebalance while the hook independently rechecks the key range bounds on liquidity adds. Tightening is instant; loosening waits 24 hours. The manager is paid only on gain above holding your tokens, ranked by a score that deposits and withdrawals cannot move in the recorded invariant tests, and an unhealthy oracle cannot block your exit. Invariant bounds tick ranges and CoPool handles pooled liquidity. Rudder adds the per-vault mandate, the hold-basket fee and the oracle-resilient exit. Our own test shows reactive curators did not beat placebo, so the claim is bounded downside, not alpha.

| Time | Segment | What is on screen | What you say |
| --- | --- | --- | --- |
| 0:00–0:30 | What no curator can do | The corridor chart, then seven bounds in sequence: range width, centre shift, interval, TWAP distance, price impact, NAV loss and daily loss budget. End on the withdrawal path ([README rules](/docs/index/#the-seven-rules-a-curator-cannot-break)). | A curator can choose a range. It cannot loosen a bound for `24 hours` ([registry source](https://github.com/Sendi0011/Rudder/raw/main/contracts/src/StrategyRegistry.sol)), spend past the daily budget, gate an exit, or move shares by checkpointing. The rules are on-chain. |
| 0:30–1:15 | How it works | Registry envelope, factory, vault, hook, then the single diagram from [`README`](/docs/index/#how-it-works). | The envelope lives on-chain. The factory pins one hook, the hook samples swaps before they execute, the vault checks every rebalance, and an unhealthy oracle cannot block a withdrawal. Ranking uses alpha versus holding, not size. |
| 1:15–3:30 | Frontend walkthrough | Show `/vaults`, the corridor chart on a vault page, then `/proof`: choose an out-of-limits range and run the live simulation against the deployed vault. Show the decoded revert and the broken limit in one shot. Finish with the recorded stale-oracle exit from [`test_WithdrawWithStaleOraclePaysProRata`](https://github.com/Sendi0011/Rudder/raw/main/contracts/test/WithdrawIndependence.t.sol). | Say plainly: this is a live simulation of the deployed contract, not a recording. The rejected call sends no transaction. The stale-oracle exit is a local test result, not a live block state. No wallet signature or broadcast appears in this capture. |
| 3:30–4:30 | Comparison and limits | Evidence table, mutation table, placebo results, known limitations and the prior-art table. | Read the placebo number as it is: the reactive mean did not beat the placebo mean. These are local measurements, not live performance. Rudder is not audited; the comparison covers the datasets searched, not the whole ecosystem. |
| 4:30–4:55 | Close | Protocol addresses and the docs route. | The contracts are on Unichain Sepolia, a testnet. The sources, deployment record and evidence are in the repository, and every page links to the markdown it came from. |

## Recording checklist

- [ ] Record your own voice in one take per section; listen back and rerecord unclear lines.
- [ ] No synthetic voices, TTS, voice clones or generated narration anywhere in the track.
- [ ] Use a clean microphone; no clipping, echo or background music under speech.
- [ ] Hide browser extensions and notifications before capturing the screen.
- [ ] Do not show a private key, seed phrase, `.env` file, RPC URL or signer prompt on screen.
- [ ] Do not broadcast a transaction or show a wallet signature during capture; the proof segment is `simulateContract` only.
- [ ] Show the chain id (Unichain Sepolia, `1301`) on the contracts panel or at the start of the walkthrough.
- [ ] Show the live out-of-limits rejection, decoded revert and broken limit in the same shot.
- [ ] Label the stale-oracle exit as a recorded local test, not a live block state.
- [ ] Show the evidence links and the not-audited limit before the close.
- [ ] Export under 4:55, add captions from your own transcript, and verify playback has no console or audio errors.

---

Rendered from commit ref main · [View source](https://github.com/Sendi0011/Rudder/blob/main/docs/VIDEO.md)
