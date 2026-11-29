import { encodeErrorResult } from "viem";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/abis/RudderHook", async () => ({
  RudderHookAbi: (await import("../../src/abis/RudderHook")).RudderHookAbi,
}));
vi.mock("@/abis/RudderVault", async () => ({
  RudderVaultAbi: (await import("../../src/abis/RudderVault")).RudderVaultAbi,
}));
vi.mock("@/abis/StrategyRegistry", async () => ({
  StrategyRegistryAbi: (await import("../../src/abis/StrategyRegistry")).StrategyRegistryAbi,
}));
vi.mock("@/abis/VaultFactory", async () => ({
  VaultFactoryAbi: (await import("../../src/abis/VaultFactory")).VaultFactoryAbi,
}));
vi.mock("@/abis/VaultMigrator", async () => ({
  VaultMigratorAbi: (await import("../../src/abis/VaultMigrator")).VaultMigratorAbi,
}));
import { RudderHookAbi } from "../../src/abis/RudderHook";
import { RudderVaultAbi } from "../../src/abis/RudderVault";
import { StrategyRegistryAbi } from "../../src/abis/StrategyRegistry";
import { VaultFactoryAbi } from "../../src/abis/VaultFactory";
import { VaultMigratorAbi } from "../../src/abis/VaultMigrator";
import {
  ERROR_MESSAGES,
  allCatalogErrors,
  catalogKey,
  decodeContractError,
  describeError,
  type ContractName,
} from "../../src/lib/errors";

type AbiEntry = { type: string; name?: string };

const abis: Record<ContractName, readonly AbiEntry[]> = {
  StrategyRegistry: StrategyRegistryAbi,
  VaultFactory: VaultFactoryAbi,
  RudderVault: RudderVaultAbi,
  VaultMigrator: VaultMigratorAbi,
  RudderHook: RudderHookAbi,
};

const catalogEntries = (Object.keys(abis) as ContractName[]).flatMap((contract) =>
  abis[contract]
    .filter((entry) => entry.type === "error")
    .map((entry) => ({ contract, name: entry.name ?? "" })),
);

const bannedWords = ["just", "simply", "seamless", "robust", "comprehensive"];

describe("error catalog", () => {
  it("covers every custom error in the five generated ABIs", () => {
    expect(catalogEntries.length).toBeGreaterThan(0);
    for (const { contract, name } of catalogEntries) {
      const key = catalogKey(contract, name);
      const message = ERROR_MESSAGES[key];
      expect(message, key).toBeTruthy();
      expect(message?.trim().length, key).toBeGreaterThan(0);
      expect(message, key).not.toBe(name);
    }
    expect(new Set(catalogEntries.map(({ contract, name }) => catalogKey(contract, name))).size).toBe(
      catalogEntries.length,
    );
  });

  it("matches the helper derived from the ABIs", () => {
    expect(allCatalogErrors()).toEqual(catalogEntries);
  });

  it("uses a different message for each error in a contract", () => {
    for (const contract of Object.keys(abis) as ContractName[]) {
      const messages = catalogEntries
        .filter((entry) => entry.contract === contract)
        .map((entry) => ERROR_MESSAGES[catalogKey(entry.contract, entry.name)]);
      expect(new Set(messages).size, contract).toBe(messages.length);
    }
  });

  it("decodes a known selector to its catalog message", () => {
    const data = encodeErrorResult({
      abi: RudderVaultAbi,
      errorName: "InvalidInit",
      args: [],
    });
    expect(data).toBe("0xab849bda");
    expect(decodeContractError("RudderVault", data)).toBe(
      ERROR_MESSAGES["RudderVault.InvalidInit"],
    );
  });

  it("falls back for data that is not a known error", () => {
    expect(decodeContractError("RudderVault", "0xdeadbeef")).toBe(
      "The transaction was rejected by the contract.",
    );
    expect(describeError("RudderVault", "BrandNewError")).toContain("BrandNewError");
  });

  it("contains no banned words", () => {
    for (const [key, message] of Object.entries(ERROR_MESSAGES)) {
      const lower = message.toLowerCase();
      for (const word of bannedWords) {
        expect(lower.includes(word), `${key} contains ${word}`).toBe(false);
      }
    }
  });
});
