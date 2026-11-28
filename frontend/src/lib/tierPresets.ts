import type { Envelope } from "@/lib/types";

export interface TierPreset {
  label: string;
  envelope: Envelope;
}

export const TIER_PRESETS = [
  {
    label: "Tier 1",
    envelope: {
      maxRangeWidth: 1200,
      maxCenterShift: 600,
      maxTwapDistanceTicks: 1200,
      minRebalanceInterval: 3600,
      maxPriceImpactBps: 200,
      maxNavLossBps: -50,
      maxDailyNavLossBps: 200,
    },
  },
  {
    label: "Tier 2",
    envelope: {
      maxRangeWidth: 2400,
      maxCenterShift: 1200,
      maxTwapDistanceTicks: 2400,
      minRebalanceInterval: 1800,
      maxPriceImpactBps: 500,
      maxNavLossBps: -100,
      maxDailyNavLossBps: 500,
    },
  },
  {
    label: "Tier 3",
    envelope: {
      maxRangeWidth: 4800,
      maxCenterShift: 2400,
      maxTwapDistanceTicks: 4800,
      minRebalanceInterval: 600,
      maxPriceImpactBps: 1000,
      maxNavLossBps: -200,
      maxDailyNavLossBps: 1000,
    },
  },
] as const satisfies readonly TierPreset[];
