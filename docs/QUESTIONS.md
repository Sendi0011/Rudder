# v2 questions

Open questions for the post-submission `post-submission/provable-loss` branch. Design choices that
were ambiguous are listed here with the default taken by the code, so they can be revisited without
blocking independent work.

## Q1. What is the "protocol maximum" for the tick-shaped envelope fields?

`EnvelopeLib` defines protocol maxima only for the loss fields
(`PROTOCOL_MAX_NAV_LOSS_BPS = 500`, `PROTOCOL_MAX_DAILY_NAV_LOSS_BPS = 1000`). It does not cap
`maxRangeWidth`, `maxCenterShift` or `maxTwapDistanceTicks` beyond "positive / non-negative", and the
vault clamps `maxPriceImpactBps` to its own `PROTOCOL_MAX_PRICE_IMPACT_BPS = 50` at use sites.

Default taken in the M1 replay: "maximally loose" sets the tick caps to the full usable tick span
(`1_774_440` width/shift, `887_220` TWAP distance), the interval to `1`, the impact cap to the
validation max `10_000` (still clamped to 50 bps on use), the NAV floor to `-500` and the daily budget
to `1000`.

Question: should these tick caps get explicit protocol constants, and if so at what values?

## Q2. Is scaled replay data acceptable?

The committed replay input is real trade timing and direction from GeckoTerminal, but sizes are
normalised (median print to `1e18`, capped at `320e18`) because the harness pool is synthetic. Evidence
labels this as a stress measure, not a PnL prediction. If a faithful replay is required, supply a
recorded pool-state stream (reserves/sqrtPrice/Liquidity per block) rather than trade prints.

## Q3. Replay window length

GeckoTerminal returns only the most recent ~300 trades, which on WETH/USDC spans ~31 minutes, so
"worst-day loss" is a single sub-day bucket. A longer window needs a data file the user provides.
