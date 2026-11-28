import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const contracts = [
  "StrategyRegistry",
  "VaultFactory",
  "RudderVault",
  "VaultMigrator",
  "RudderHook",
];

type CoverageRecord = {
  kind: string;
  status: "ui" | "internal" | "not exposed";
  location?: string;
  reason?: string;
};

const coverage = JSON.parse(
  readFileSync(join(root, "abi-coverage.json"), "utf8"),
) as { entries: Record<string, CoverageRecord> };

function abiKeys() {
  return contracts.flatMap((contract) => {
    const source = readFileSync(
      join(root, "src", "abis", `${contract}.ts`),
      "utf8",
    );
    const match = source.match(/export const \w+Abi = ([\s\S]*?) as const;/);
    if (!match?.[1]) throw new Error(`No ABI literal for ${contract}`);
    const abi = JSON.parse(match[1]) as Array<{
      type: string;
      name?: string;
      inputs?: Array<{ type: string }>;
    }>;
    return abi
      .filter((entry) => ["function", "event", "error"].includes(entry.type))
      .map((entry) => {
        const inputs = (entry.inputs ?? []).map((input) => input.type).join(",");
        return `${contract}.${entry?.name}(${inputs})`;
      });
  });
}

describe("ABI coverage", () => {
  it("maps every generated function, event and custom error", () => {
    const keys = abiKeys();
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter((key) => !coverage.entries[key])).toEqual([]);
    expect(Object.keys(coverage.entries).filter((key) => !keys.includes(key))).toEqual([]);
  });

  it("gives every mapped entry a valid status and target", () => {
    for (const record of Object.values(coverage.entries)) {
      expect(["function", "event", "error"]).toContain(record.kind);
      expect(["ui", "internal", "not exposed"]).toContain(record.status);
      if (record.status === "ui") expect(record.location).toBeTruthy();
      if (record.status !== "ui") expect(record.reason).toBeTruthy();
    }
  });

  it("covers the interface gaps from the coverage audit", () => {
    const gaps = [
      "StrategyRegistry.registerStrategy(tuple)",
      "VaultFactory.createVault(uint256,tuple,uint16)",
      "StrategyRegistry.tightenEnvelope(uint256,tuple)",
      "StrategyRegistry.queueLoosenEnvelope(uint256,tuple)",
      "StrategyRegistry.applyLoosenEnvelope(uint256)",
      "RudderHook.setPaused(bool)",
    ];
    for (const key of gaps) expect(coverage.entries[key]?.status).toBe("ui");
  });
});
