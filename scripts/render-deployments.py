#!/usr/bin/env python3
"""Render the deployed-contract table from contracts/deployments.json."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "contracts" / "deployments.json"
EXPLORER = "https://sepolia.uniscan.xyz/address/{address}"

LABELS = {
    "poolManager": "PoolManager",
    "rudderHook": "RudderHook",
    "strategyRegistry": "StrategyRegistry",
    "vaultFactory": "VaultFactory",
    "vaultImplementation": "RudderVault implementation",
    "vaultMigrator": "VaultMigrator",
}


def main() -> None:
    deployments = json.loads(DATA.read_text(encoding="utf-8"))
    lines = [
        "| Contract | Address | Explorer |",
        "| --- | --- | --- |",
    ]
    for key, label in LABELS.items():
        address = deployments[key]
        explorer = EXPLORER.format(address=address.lower())
        lines.append(f"| {label} | `{address}` | [sepolia.uniscan.xyz]({explorer}) |")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
