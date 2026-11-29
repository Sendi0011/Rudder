import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const frontend = resolve(here, "..");
const abiDirectory = join(frontend, "src", "abis");
const coveragePath = join(frontend, "abi-coverage.json");
const contracts = [
  "StrategyRegistry",
  "VaultFactory",
  "RudderVault",
  "VaultMigrator",
  "RudderHook",
];

export function abiKey(contract, entry) {
  const inputs = (entry.inputs ?? []).map((input) => input.type).join(",");
  return `${contract}.${entry.name}(${inputs})`;
}

export async function readAbiEntries() {
  const entries = [];
  for (const contract of contracts) {
    const source = await readFile(join(abiDirectory, `${contract}.ts`), "utf8");
    const match = source.match(/export const \w+Abi = ([\s\S]*?) as const;/);
    if (!match) throw new Error(`No ABI literal found for ${contract}`);
    const abi = JSON.parse(match[1]);
    for (const entry of abi) {
      if (!["function", "event", "error"].includes(entry.type)) continue;
      entries.push({ contract, entry, key: abiKey(contract, entry) });
    }
  }
  return entries;
}

export async function readCoverage() {
  return JSON.parse(await readFile(coveragePath, "utf8"));
}

function validate(entries, coverage) {
  const problems = [];
  const keys = new Set();
  for (const { key } of entries) {
    if (keys.has(key)) problems.push(`duplicate ABI entry: ${key}`);
    keys.add(key);
    const record = coverage.entries?.[key];
    if (!record) {
      problems.push(`missing: ${key}`);
      continue;
    }
    if (!["ui", "internal", "not exposed"].includes(record.status)) {
      problems.push(`invalid status: ${key}`);
    }
    if (record.status === "ui" && !record.location) {
      problems.push(`missing location: ${key}`);
    }
    if (record.status !== "ui" && !record.reason) {
      problems.push(`missing reason: ${key}`);
    }
  }
  for (const key of Object.keys(coverage.entries ?? {})) {
    if (!keys.has(key)) problems.push(`stale map entry: ${key}`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const entries = await readAbiEntries();
  if (process.argv.includes("--generate")) {
    const coverage = { source: "generated frontend ABIs", entries: {} };
    for (const { key, entry } of entries) coverage.entries[key] = { kind: entry.type, status: "not exposed", reason: "Not surfaced in this interface." };
    await writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");
    console.log(`wrote abi-coverage.json with ${entries.length} entries`);
  } else {
    const coverage = await readCoverage();
    const problems = validate(entries, coverage);
    const counts = { ui: 0, internal: 0, "not exposed": 0 };
    for (const { key, entry } of entries) {
      const record = coverage.entries[key];
      if (record) counts[record.status] += 1;
      if (!process.argv.includes("--quiet")) {
        const target = record?.status === "ui" ? record.location : record?.reason ?? "MISSING";
        console.log(`${key.padEnd(74)} ${entry.type.padEnd(8)} ${record?.status ?? "MISSING"}  ${target}`);
      }
    }
    console.log(`ABI coverage: ${entries.length} entries; ${counts.ui} ui, ${counts.internal} internal, ${counts["not exposed"]} not exposed`);
    if (problems.length) {
      for (const problem of problems) console.error(problem);
      process.exitCode = 1;
    }
  }
}

export { validate };
