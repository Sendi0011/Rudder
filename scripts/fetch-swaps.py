#!/usr/bin/env python3
"""Fetch recent real swap prints for a Uniswap pool and emit a deterministic replay file.

The replay harness (contracts/test/v2/ReplayHarness.t.sol) consumes `data/swaps.json`.
This script only fetches and normalises; the harness never touches the network, so CI
and local runs replay identical bytes.

Data source: GeckoTerminal public API (no key). Amounts are normalised so the median
trade maps to 1e18 token0 units and every trade is capped, because the replay pool is a
synthetic 1:1 v4 pool, not the real pool. This preserves trade *timing and direction*
(and relative size below the cap) but is not a faithful PnL reconstruction of the pair.

Usage:
    python3 scripts/fetch-swaps.py [--out data/swaps.json]

Requires network access to api.geckoterminal.com.
"""

import argparse
import json
import statistics
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

NETWORK = "eth"
# Uniswap v3 WETH/USDC 0.05% pool on Ethereum.
POOL = "0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640"
PAIR = "WETH/USDC"
VENUE = "Uniswap v3 0.05% (Ethereum)"
API = f"https://api.geckoterminal.com/api/v2/networks/{NETWORK}/pools/{POOL}/trades"

# WETH and USDC addresses (for classifying trade direction).
WETH = "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"
USDC = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"

MEDIAN_TARGET = 10**18  # median trade maps to this many token0 units
CAP = 320 * 10**18  # per-swap cap in token0 units


def fetch() -> list:
    req = urllib.request.Request(API, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.load(resp)
    return payload["data"]


def normalise(raw: list):
    rows = []
    for trade in raw:
        a = trade["attributes"]
        if a.get("is_anomalous"):
            continue
        ts = int(datetime.fromisoformat(a["block_timestamp"].replace("Z", "+00:00")).timestamp())
        usd = float(a["volume_in_usd"])
        if usd <= 0:
            continue
        # sell = WETH in / USDC out => token0 in (zeroForOne). buy = USDC in / WETH out => token1 in.
        if a["kind"] == "sell" and a["from_token_address"].lower() == WETH:
            zero_for_one = True
        elif a["kind"] == "buy" and a["to_token_address"].lower() == WETH:
            zero_for_one = False
        else:
            # Direction by token addresses if kind is unexpected.
            zero_for_one = a["from_token_address"].lower() == WETH
        rows.append((ts, zero_for_one, usd))
    rows.sort(key=lambda r: (r[0], r[1], r[2]))
    return rows


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="data/swaps.json")
    args = parser.parse_args()

    rows = normalise(fetch())
    if not rows:
        print("no usable trades returned", file=sys.stderr)
        return 1

    vols = sorted(r[2] for r in rows)
    median_usd = statistics.median(vols)
    scale = MEDIAN_TARGET / median_usd

    ts_l, dir_l, amt_l = [], [], []
    capped = 0
    for ts, zero_for_one, usd in rows:
        amt = int(round(usd * scale))
        if amt < 1:
            amt = 1
        if amt > CAP:
            amt = CAP
            capped += 1
        ts_l.append(str(ts))
        dir_l.append("1" if zero_for_one else "0")
        amt_l.append(str(amt))

    out = {
        "pair": PAIR,
        "venue": VENUE,
        "pool": POOL,
        "network": NETWORK,
        "source": API,
        "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "periodStart": str(rows[0][0]),
        "periodEnd": str(rows[-1][0]),
        "count": str(len(rows)),
        "medianUsd": f"{median_usd:.6f}",
        "scaleUsdPerToken0": f"{scale:.6f}",
        "capToken0": str(CAP),
        "cappedTrades": str(capped),
        "note": "Amounts normalised so median USD print maps to 1e18; capped. Direction/timing real; sizes scaled for a synthetic pool.",
        "ts": ts_l,
        "dir": dir_l,
        "amt": amt_l,
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")

    sample = dict(out)
    k = min(20, len(ts_l))
    sample["ts"], sample["dir"], sample["amt"] = ts_l[:k], dir_l[:k], amt_l[:k]
    sample["count"] = str(k)
    sample["note"] = sample["note"] + " Truncated to first 20 prints as an offline schema example."
    Path("data/swaps_sample.json").write_text(json.dumps(sample, indent=2) + "\n", encoding="utf-8")

    span = rows[-1][0] - rows[0][0]
    print(f"wrote {out_path}: {len(rows)} trades, span {span}s, median ${median_usd:.2f}, capped {capped}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
