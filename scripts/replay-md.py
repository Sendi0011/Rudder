#!/usr/bin/env python3
"""Render evidence/v2/replay.md from evidence/v2/replay.json (deterministic)."""

import json
from datetime import datetime, timezone
from pathlib import Path

src = Path("evidence/v2/replay.json")
dst = Path("evidence/v2/replay.md")
d = json.loads(src.read_text(encoding="utf-8"))


def dt(ts):
    return datetime.fromtimestamp(int(ts), tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


minutes = d["periodSeconds"] / 60
body = f"""# Replay evidence (v2)

Generated from `evidence/v2/replay.json` by `scripts/replay-md.py`. Every figure here is read
from that JSON, which `test_ReplayEvidence` writes when run with `WRITE_EVIDENCE=1`.

## Setup

- Pair: {d["pair"]}
- Source: {d["source"]}
- Period: {dt(d["periodStart"])} to {dt(d["periodEnd"])} ({minutes:.1f} min)
- Swaps replayed: {d["swaps"]}
- Curator tactic: on every print, attempt a concentrated 600-tick range centred on spot.

Two envelopes replay the identical print stream from the identical snapshotted state:

| Envelope | maxRangeWidth | maxCenterShift | maxTwapDistanceTicks | minRebalanceInterval | maxPriceImpactBps | maxNavLossBps | maxDailyNavLossBps |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bounded | {d["boundedMaxRangeWidth"]} | {d["boundedMaxCenterShift"]} | {d["boundedMaxTwapDistanceTicks"]} | {d["boundedMinRebalanceInterval"]} | {d["boundedMaxPriceImpactBps"]} | {d["boundedMaxNavLossBps"]} | {d["boundedMaxDailyNavLossBps"]} |
| max-loose | {d["looseMaxRangeWidth"]} | {d["looseMaxCenterShift"]} | {d["looseMaxTwapDistanceTicks"]} | {d["looseMinRebalanceInterval"]} | {d["looseMaxPriceImpactBps"]} | {d["looseMaxNavLossBps"]} | {d["looseMaxDailyNavLossBps"]} |

## Results

| Metric | Bounded | Max-loose |
| --- | --- | --- |
| Worst-day NAV drawdown (bps) | {d["worstDayLossBpsBounded"]} | {d["worstDayLossBpsLoose"]} |
| End-of-window NAV loss (bps) | {d["endLossBpsBounded"]} | {d["endLossBpsLoose"]} |
| Curator moves refused | {d["movesRefusedBounded"]} / {d["swaps"]} | {d["movesRefusedLoose"]} / {d["swaps"]} |

## Method

{d["method"]}

`test_ReplayIsDeterministic` replays the bounded case twice from the same snapshot and asserts the
swap count, refusal count, drawdown, end loss and NAV endpoints are identical.

## Limits

{d["limits"]}

- The recorded window is about {minutes:.0f} minutes, so "worst day" is the worst drawdown within that
  single bucket, not a full 24-hour session.
- The replay pool is synthetic and the protocol fee is 0.3%; frequent recentring therefore pays real
  swap fees. The absolute bps are a stress measure, not a prediction for the real pool.
"""
dst.write_text(body, encoding="utf-8")
print(f"wrote {dst}")
