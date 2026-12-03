import type { Envelope } from "@/lib/types";

export const PROTOCOL_MAX_PRICE_IMPACT_BPS = 50;

export const ENVELOPE_LIMITS = {
  maxNavLossFloor: -500,
  maxDailyNavLossBps: 1000,
  maxPriceImpactBps: 10000,
} as const;

export function effectivePriceImpactBps(envelope: Envelope): number {
  return Math.min(PROTOCOL_MAX_PRICE_IMPACT_BPS, envelope.maxPriceImpactBps);
}

export function validateEnvelope(envelope: Envelope): string[] {
  const messages: string[] = [];

  if (envelope.maxRangeWidth <= 0) {
    messages.push("Range width must be greater than 0 ticks.");
  }
  if (envelope.maxCenterShift < 0) {
    messages.push("Center shift cannot be negative.");
  }
  if (envelope.maxTwapDistanceTicks < 0) {
    messages.push("TWAP distance cannot be negative.");
  }
  if (envelope.minRebalanceInterval === 0) {
    messages.push("Rebalance interval must be nonzero.");
  }
  if (envelope.maxPriceImpactBps > ENVELOPE_LIMITS.maxPriceImpactBps) {
    messages.push(`Price impact must be at most ${ENVELOPE_LIMITS.maxPriceImpactBps} bps.`);
  }
  if (envelope.maxNavLossBps > 0) {
    messages.push("NAV loss floor cannot be positive.");
  }
  if (envelope.maxNavLossBps < ENVELOPE_LIMITS.maxNavLossFloor) {
    messages.push(`NAV loss floor cannot be below ${ENVELOPE_LIMITS.maxNavLossFloor} bps.`);
  }
  if (envelope.maxDailyNavLossBps === 0) {
    messages.push("Daily NAV loss budget must be nonzero.");
  }
  if (envelope.maxDailyNavLossBps > ENVELOPE_LIMITS.maxDailyNavLossBps) {
    messages.push(`Daily NAV loss budget must be at most ${ENVELOPE_LIMITS.maxDailyNavLossBps} bps.`);
  }
  if (Math.abs(envelope.maxNavLossBps) > Math.floor(envelope.maxDailyNavLossBps / 2)) {
    messages.push("NAV loss floor magnitude must not exceed half the daily budget.");
  }

  return messages;
}

export function isTighterEnvelope(current: Envelope, next: Envelope): boolean {
  return (
    next.maxRangeWidth <= current.maxRangeWidth &&
    next.maxCenterShift <= current.maxCenterShift &&
    next.maxTwapDistanceTicks <= current.maxTwapDistanceTicks &&
    next.minRebalanceInterval >= current.minRebalanceInterval &&
    next.maxPriceImpactBps <= current.maxPriceImpactBps &&
    next.maxNavLossBps >= current.maxNavLossBps &&
    next.maxDailyNavLossBps <= current.maxDailyNavLossBps
  );
}

function percentFromBps(bps: number): string {
  return `${bps / 100}%`;
}

export function envelopeEffect(envelope: Envelope): {
  widthTicks: number;
  maxMoveTicks: number;
  maxPriceImpactPercent: string;
  dailyLossPercent: string;
} {
  return {
    widthTicks: envelope.maxRangeWidth,
    maxMoveTicks: envelope.maxCenterShift,
    maxPriceImpactPercent: percentFromBps(effectivePriceImpactBps(envelope)),
    dailyLossPercent: percentFromBps(envelope.maxDailyNavLossBps),
  };
}
