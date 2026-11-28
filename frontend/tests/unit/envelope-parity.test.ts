import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { envelopeEffect, isTighterEnvelope, validateEnvelope } from "../../src/lib/envelope";
import type { Envelope } from "../../src/lib/types";

type Fixture = {
  valid: { name: string; envelope: Envelope }[];
  invalid: { name: string; envelope: Envelope; error: string }[];
  tighter: { current: Envelope; next: Envelope }[];
  notTighter: { current: Envelope; next: Envelope }[];
};

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), "src/lib/__fixtures__/envelope_vectors.json"), "utf8"),
) as Fixture;

const seeds: Envelope[] = [
  {
    maxRangeWidth: 1200,
    maxCenterShift: 600,
    maxTwapDistanceTicks: 1200,
    minRebalanceInterval: 3600,
    maxPriceImpactBps: 200,
    maxNavLossBps: -50,
    maxDailyNavLossBps: 200,
  },
  {
    maxRangeWidth: 2400,
    maxCenterShift: 1200,
    maxTwapDistanceTicks: 2400,
    minRebalanceInterval: 1800,
    maxPriceImpactBps: 500,
    maxNavLossBps: -100,
    maxDailyNavLossBps: 500,
  },
  {
    maxRangeWidth: 4800,
    maxCenterShift: 2400,
    maxTwapDistanceTicks: 4800,
    minRebalanceInterval: 600,
    maxPriceImpactBps: 1000,
    maxNavLossBps: -200,
    maxDailyNavLossBps: 1000,
  },
];

describe("envelope parity", () => {
  it("accepts every valid vector and all three Seed.s.sol presets", () => {
    expect(fixture.valid.length + fixture.invalid.length).toBeGreaterThanOrEqual(12);
    for (const vector of fixture.valid) {
      expect(validateEnvelope(vector.envelope), vector.name).toEqual([]);
    }
    for (const [index, envelope] of seeds.entries()) {
      expect(validateEnvelope(envelope), `Seed.s.sol preset ${index + 1}`).toEqual([]);
    }
  });

  it("reports the failing Solidity rule for every invalid vector", () => {
    for (const vector of fixture.invalid) {
      const messages = validateEnvelope(vector.envelope);
      expect(messages, vector.name).not.toEqual([]);
      expect(
        messages.some((message) => message.toLowerCase().includes(vector.error.toLowerCase())),
        `${vector.name}: ${messages.join(" | ")}`,
      ).toBe(true);
    }
  });

  it("matches EnvelopeLib.isTighter on every fixture pair", () => {
    for (const [index, pair] of fixture.tighter.entries()) {
      expect(isTighterEnvelope(pair.current, pair.next), `tighter ${index}`).toBe(true);
    }
    for (const [index, pair] of fixture.notTighter.entries()) {
      expect(isTighterEnvelope(pair.current, pair.next), `not tighter ${index}`).toBe(false);
    }
    expect(fixture.tighter.length, "tighter pairs").toBeGreaterThanOrEqual(4);
    expect(fixture.notTighter.length, "not tighter pairs").toBeGreaterThanOrEqual(4);
  });

  it("describes the seed envelopes in plain language", () => {
    expect(envelopeEffect(seeds[0]!)).toEqual({
      widthTicks: 1200,
      maxMoveTicks: 600,
      maxPriceImpactPercent: "2%",
      dailyLossPercent: "2%",
    });
    expect(envelopeEffect(seeds[2]!)).toEqual({
      widthTicks: 4800,
      maxMoveTicks: 2400,
      maxPriceImpactPercent: "10%",
      dailyLossPercent: "10%",
    });
  });
});
