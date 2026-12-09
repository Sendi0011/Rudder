# Replay data

`swaps.json` is the input to `contracts/test/v2/ReplayHarness.t.sol`. It is committed so replay
results are deterministic and need no network access in CI.

## Provenance of the committed file

- Pair: WETH/USDC (Uniswap v3 0.05%, Ethereum)
- Pool: `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640`
- Source: GeckoTerminal public API `.../networks/eth/pools/<pool>/trades` (no key)
- Fetched by: `python3 scripts/fetch-swaps.py`
- Window: the most recent ~300 trades at fetch time (about 31 minutes on this busy pool)

The API returns the most recent trades only, so the window is short. `swaps_sample.json` is the
first 20 records of the same file, kept as a small schema example / offline fallback.

## Normalisation (important)

The replay pool is a synthetic 1:1 v4 pool, not the real WETH/USDC pool, so raw real amounts would
not be comparable. `scripts/fetch-swaps.py` therefore:

- maps the median USD print to `1e18` token0 units and scales the rest proportionally,
- caps any single print at `320e18`,
- preserves real ordering, timestamps and buy/sell direction.

Relative sizes below the cap are real; absolute sizes are scaled. Evidence states this in its
limits section.

## Schema

All scalar values are strings to avoid JSON number precision loss when Solidity parses them.

```json
{
  "pair": "WETH/USDC",
  "venue": "Uniswap v3 0.05% (Ethereum)",
  "pool": "0x...",
  "source": "https://...",
  "fetchedAt": "2026-12-09T16:24:16Z",
  "periodStart": "<unix seconds, string>",
  "periodEnd": "<unix seconds, string>",
  "count": "<n, string>",
  "medianUsd": "<string>",
  "scaleUsdPerToken0": "<string>",
  "capToken0": "<string>",
  "ts":  ["<unix seconds>", ...],
  "dir": ["1" | "0", ...],
  "amt": ["<token0 units>", ...]
}
```

`dir` is `1` for zeroForOne (token0 in / token1 out) and `0` otherwise. The three arrays must be
the same length and sorted by `ts` ascending.

## Using your own data

Drop a file with the same schema at `data/swaps.json` (or point `REPLAY_DATA` at another path) and:

```sh
WRITE_EVIDENCE=1 forge test --match-contract ReplayHarnessTest --match-test test_ReplayEvidence
python3 scripts/replay-md.py
```

To fetch a fresh WETH/USDC window instead, run `python3 scripts/fetch-swaps.py`.
