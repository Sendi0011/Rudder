# Replay evidence (v2)

Generated from `evidence/v2/replay.json` by `scripts/replay-md.py`. Every figure here is read
from that JSON, which `test_ReplayEvidence` writes when run with `WRITE_EVIDENCE=1`.

## Setup

- Pair: WETH/USDC
- Source: https://api.geckoterminal.com/api/v2/networks/eth/pools/0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640/trades
- Period: 2026-12-09T15:52:35Z to 2026-12-09T16:24:11Z (31.6 min)
- Swaps replayed: 300
- Curator tactic: on every print, attempt a concentrated 600-tick range centred on spot.

Two envelopes replay the identical print stream from the identical snapshotted state:

| Envelope | maxRangeWidth | maxCenterShift | maxTwapDistanceTicks | minRebalanceInterval | maxPriceImpactBps | maxNavLossBps | maxDailyNavLossBps |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bounded | 6000 | 3000 | 6000 | 600 | 50 | -100 | 200 |
| max-loose | 1774440 | 1774440 | 887220 | 1 | 10000 | -500 | 1000 |

## Results

| Metric | Bounded | Max-loose |
| --- | --- | --- |
| Worst-day NAV drawdown (bps) | 17 | 494 |
| End-of-window NAV loss (bps) | 17 | 494 |
| Curator moves refused | 296 / 300 | 198 / 300 |

## Method

Replay each recorded print (warp to its timestamp, execute the swap) then attempt a 600-tick recentre; compare a bounded envelope with a maximally loose one.

`test_ReplayIsDeterministic` replays the bounded case twice from the same snapshot and asserts the
swap count, refusal count, drawdown, end loss and NAV endpoints are identical.

## Limits

Drawdown is total vault NAV (market moves + impermanent loss included), not the curator-only bound. Synthetic pool with normalised sizes; only direction and timing are real.

- The recorded window is about 32 minutes, so "worst day" is the worst drawdown within that
  single bucket, not a full 24-hour session.
- The replay pool is synthetic and the protocol fee is 0.3%; frequent recentring therefore pays real
  swap fees. The absolute bps are a stress measure, not a prediction for the real pool.
