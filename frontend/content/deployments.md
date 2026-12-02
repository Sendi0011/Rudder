# Deployments

Live deployment on Unichain Sepolia (chain `1301`) was broadcast on `2026-12-01` from commit
`a0b87c40b1e7d0934f8c5056801bdba29d901f15`. Toolchain: `forge Version: 1.4.4-stable`, commit
`05794498bf47257b144e2e2789a1d5bf8566be0e`, built `2025-11-03T23:47:15.213010000Z`, profile
`maxperf`. The README table is filled from `contracts/deployments.json` and `contracts/seed.json`.
`broadcast/` holds the transaction receipts and is not committed.

The deploy script mines a CREATE2 salt at runtime against the canonical deterministic deployment
proxy and calls that proxy directly. The hook address therefore matches the mined address without
relying on Foundry's `new C{salt: ...}` sender. A local test etches the canonical proxy runtime and
rejects a selector-encoded call; see `contracts/test/DeployScriptTest.t.sol`.

The dry run predicted hook `0xCAF13Fd7043EEd52d8FB5C720197093914c88880` (low 14 bits `0x880`) and
the script's `HookOwnerMismatch` guard confirmed `hook.owner() == OWNER`. The broadcast produced the
same address. The salt miner skips candidate salts whose address already has code, so the redeploy
does not collide with the previous hook.

Every `forge script` call passes `--private-key "$PRIVATE_KEY" --sender "$DEPLOYER_ADDRESS"`. If
`DEPLOYER_ACCOUNT` is set, use `--account "$DEPLOYER_ACCOUNT" --sender "$DEPLOYER_ADDRESS"` instead.
Broadcasts also pass `--slow` so transactions stay ordered.

A dry run executes the script body, so `Deploy.s.sol` would overwrite `contracts/deployments.json`
with `WRITE_DEPLOYMENTS=1`. Run dry runs with `WRITE_DEPLOYMENTS=0`.

## Deployed contracts

| Contract | Address | Explorer |
| --- | --- | --- |
| RudderHook | `0xCAF13Fd7043EEd52d8FB5C720197093914c88880` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xcaf13fd7043eed52d8fb5c720197093914c88880) |
| StrategyRegistry | `0x4fE4950a62092D80CC6DCAd4dBF1Ce5Be69f6bBd` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x4fe4950a62092d80cc6dcad4dbf1ce5be69f6bbd) |
| RudderVault implementation | `0xFEc3ed584670f96E6bf61A4aBB8cf3A31626d3c5` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xfec3ed584670f96e6bf61a4abb8cf3a31626d3c5) |
| VaultFactory | `0x69A341b91B9cb8Ae1964C7A093eF919a7D7B93F6` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x69a341b91b9cb8ae1964c7a093ef919a7d7b93f6) |
| VaultMigrator | `0x86e13f5Ed4F1d33492ae694C1b17E8F1b553C864` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x86e13f5ed4f1d33492ae694c1b17e8f1b553c864) |
| PoolManager | `0x00B036B58a818B1BC34d502D3fE730Db729e62AC` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x00b036b58a818b1bc34d502d3fe730db729e62ac) |
| Token0 | `0xB7f64648de5d9F9088b7fCb6F54d701cCbc67ebb` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xb7f64648de5d9f9088b7fcb6f54d701ccbc67ebb) |
| Token1 | `0xfc06a9125CcF6c6ec8568E4FBEbBd3c4315Eb5cC` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xfc06a9125ccf6c6ec8568e4fbebbd3c4315eb5cc) |
| Vault0 | `0xdF57eBEFF203e59DE8903e95dAc0AAED230500eA` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xdf57ebeff203e59de8903e95dac0aaed230500ea) |
| Vault1 | `0x3C1E2FB276cd929f347F0cd740d65eb3fe1100CA` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x3c1e2fb276cd929f347f0cd740d65eb3fe1100ca) |
| Vault2 | `0xc7171a28a8970F9C0d19DB42717Ae90e66115b1e` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0xc7171a28a8970f9c0d19db42717ae90e66115b1e) |
| Swap router | `0x8D33696373b2F1D2a54284B7766AF3065460A94A` | [sepolia.uniscan.xyz](https://sepolia.uniscan.xyz/address/0x8d33696373b2f1d2a54284b7766af3065460a94a) |

## Transaction hashes

From `broadcast/Deploy.s.sol/1301/run-latest.json` (not committed):

- `0x39db5ddf3f268a1466a031621b892ccd9904801832a835171b22393c908cc103` — StrategyRegistry
- `0xffcbbfc789abef3296be4adb0cf565d54516b37bdff20e2bfe829ab96efda434` — RudderVault implementation
- `0x6c81a0d8066e8b5d27fe202bdc98229d7a2ba429465f553504164317a24f3a31` — hook via CREATE2 proxy
- `0x825d1c8b9d8d271c0b04e30807262a49777c7725c4ac11e1d2fe1f156d9693c7` — VaultFactory
- `0x88f03c6fd01770302f295e80a1f252243de3c92fba42c71973041e12302d7677` — `hook.setVaultFactory`
- `0xb9e594068f75c91563dffc137e183c63ac8f879abe8a7ce50ac16d15697faa4c` — `registry.setFactory`

VaultMigrator was broadcast separately with `DeployMigrator.s.sol`:

- `0x7fed6fc4c3d213bb61e86a6a51106c22db8a88f89a9e0e7b238a577838a8c666` — VaultMigrator deployment

From `broadcast/Seed.s.sol/1301/run-latest.json` (not committed):

- `0x6a87fb7e8b463d82d65e8b96f00fbae07d6bd200552d3deb7e479978de43c090` — token1 deployment
- `0x7174e88a48c3b190e585b41e11474c13a672f127430d7bf729cfa96c0420b2a1` — token0 deployment
- `0x596e3b200c33309b22b147cef402f5b890d9cda55d2b60035d94cb946c2f04aa` — token1 mint
- `0xacd3abbcb89c19b8b7ba8bb65254c670fbc5bc38bf9fd680a475ae64e154bb29` — token0 mint
- `0xea52ee9983d41a007e53febf8be4fec06e3ca52b50a03f0e54762cb7d1ba9cd5` — swap router deployment
- `0x5daf1e06ba60e862544592c25af459e4cb809c364dfab76a00e711987b51bd59` — token0 approval
- `0xdf506b5917c53ef61a4ce0a80b10d962fda492b340552b0968b5b757abdd16e1` — token1 approval
- `0x3625c72aac4507bc9fd2421eef725e05344f5a31958104bdc6d8496ec6c77e1a` — pool initialize
- `0x9cae467f7c4311856a075d2440d5991e400146ab6bc877bfbf0d36d4b7b0b838` — strategy 0 registration
- `0x25c4839ae9c98129373e03b19ad4477074cb2a4128c54539bb2d26703b77d930` — vault0 creation
- `0x6c59c3a3ba0a68e6294cbb79ccee06db72e319687bc9775c2cc6825f5e4ff89b` — token0 approval for vault0
- `0xd7ade40f6738551956bbb1602235deacbd437991703270b987348af94ba87a93` — token1 approval for vault0
- `0x93cf9ce3b809c6c9ddafbca62ffed8fc30184e2ebbe496e62add7c39c691f0d8` — vault0 rebalance
- `0x26bb68c677a894b93f513a7b0350a3dd2b28a23aff7b040f6954390120d8ab04` — vault0 deposit
- `0xebf3fab161204cd7f7beb31544aa3bfbb7e8ee9edf1ae20279797d18bb1f74b9` — strategy 1 registration
- `0x81ed8b146c377afd37f7f6fe2abb6632ada9116dbdba0cc582e6fd4c8c0db237` — vault1 creation
- `0xfeb5da6b9fcea754fc59665dbb9b60b19a762351e3208c9e15af52b45d3e389b` — token0 approval for vault1
- `0x8304f6f2f5aa3d50326cb83381a72e16f3d1d89f68ad73356dc7e6e3adea0472` — token1 approval for vault1
- `0xb534517a67f884e768ec109a6ef18d599b64bbfec030ba109da08ada89cf2bdb` — vault1 rebalance
- `0x3f689bc95abaf472bfea5b58d238582fc63fca598223b7956c54357f316e995b` — vault1 deposit
- `0xaa88655eb92da5b1d0c9fb0b1acb4a8baba9784d2ce064b24a95bf4aeebb3e9e` — strategy 2 registration
- `0x33eccb8b3e3a4a6588d2fc143d118216e23c58ec84b571741d0286b035380318` — vault2 creation
- `0x87e5559c23017d6b3e4fb0899a23e10f1db0b7441e177e6b23e8abb91ff8081e` — token0 approval for vault2
- `0xa6167360059bd58d4d2c48886fd5e0b69680168bc4fe2353d4eafe9a63821e4e` — token1 approval for vault2
- `0xc1be478437bcbf67423a5e6c6eecb97eb2782e64abff7990acf2fbd37d9ac22f` — vault2 rebalance
- `0x976632f35d6482a272bc334468e2b8ac6622cef0976ef751adaf1c814bb0d62c` — vault2 deposit

## Checks before broadcast

- Deploy dry run: hook `0xCAF13Fd7043EEd52d8FB5C720197093914c88880`, low 14 bits `0x880`, owner
  matched `OWNER`, `contracts/deployments.json` left empty by `WRITE_DEPLOYMENTS=0`.
- Seed dry run: three vaults and router predicted; broadcast produced the same addresses.
- Seed state: `contracts/seed.json` exists, pool tick `0` equals `START_TICK`, and all three vaults
  report `totalAssetsValue()` of `200000000000000000000`.
- `Seed.s.sol` sets `maxPriceImpactBps` to `50` for all three tiers; `verify-deployment.sh --phase full`
  checks each seeded strategy.
- Fork lifecycle test at commit `a0b87c4`: `[PASS] test_Fork_DepositSwapRebalanceWithdraw()`,
  `1 passed; 0 failed; 0 skipped`.

## Activity

Six manual `Activity.s.sol` broadcasts with `ACTIVITY_RUN=0..5`, `--slow`, and 60 seconds between
runs:

| Run | Pool tick | Narrowest vault range |
| --- | --- | --- |
| 0 | -1 | [-600, 600] |
| 1 | 0 | [-600, 600] |
| 2 | -1 | [-600, 600] |
| 3 | 0 | [-600, 600] |
| 4 | -1 | [-600, 600] |
| 5 | 0 | [-600, 600] |

Runs 1, 2, and 3 hit intermittent provider fork-init errors before any transaction was sent. Each
was retried and completed; no failed attempt consumed a nonce.

The manual activity run 5 broadcast contains these transaction receipts:

- `0xea3d9bb4756165f9c4db467f6a1d11e251001f0e3feba48d086694bdf673ce66` — token0 approval
- `0x6e2144b9dc93699a8e938eb2ba425e06bc0c67d80b636aa01e825ea1e81c4b0f` — token1 approval
- `0xbd89da2e5fcb33a152363140902cd72fc13f7b4984ebe5e4678ca4e54bb63086` — swap toward the starting tick

`hook.isOracleReady(poolKey)` returned `true`.

The background loop command is:

```sh
nohup scripts/activity.sh > activity.log 2>&1 &
```

`activity.log` is not committed. The loop uses `SLEEP_SECONDS` (default `60`) and continues the
`ACTIVITY_RUN` counter from the environment.

## Explorer verification

`forge verify-contract` verified `StrategyRegistry` and the `RudderVault` implementation through the
Unichain Sepolia Blockscout API. Verification attempts for `RudderHook`, `VaultFactory`, and
`VaultMigrator` hit the public Blockscout rate limit; the runtime code and code-hash checks below
still pass for all five deployed contracts.

## Verification log

Use `--phase deploy` right after broadcasting `Deploy.s.sol`, then `--phase full` after Seed and
Activity and the README table fill:

```sh
bash scripts/verify-deployment.sh --phase deploy
bash scripts/verify-deployment.sh --phase full
```

Recorded output from the final full run:

```text
$ bash scripts/verify-deployment.sh --phase full
| Check | Result | Detail |
| --- | --- | --- |
| README address: RudderHook | PASS | 0xCAF13Fd7043EEd52d8FB5C720197093914c88880 |
| README address: StrategyRegistry | PASS | 0x4fE4950a62092D80CC6DCAd4dBF1Ce5Be69f6bBd |
| README address: RudderVault implementation | PASS | 0xFEc3ed584670f96E6bf61A4aBB8cf3A31626d3c5 |
| README address: VaultFactory | PASS | 0x69A341b91B9cb8Ae1964C7A093eF919a7D7B93F6 |
| README address: VaultMigrator | PASS | 0x86e13f5Ed4F1d33492ae694C1b17E8F1b553C864 |
| README address: PoolManager | PASS | 0x00B036B58a818B1BC34d502D3fE730Db729e62AC |
| runtime code: RudderHook | PASS | 7987 bytes |
| runtime code: StrategyRegistry | PASS | 7004 bytes |
| runtime code: RudderVault implementation | PASS | 18093 bytes |
| runtime code: VaultFactory | PASS | 2568 bytes |
| runtime code: VaultMigrator | PASS | 1549 bytes |
| runtime code: PoolManager | PASS | 24009 bytes |
| code hash: RudderHook | PASS | 5 immutable spans zeroed |
| code hash: StrategyRegistry | PASS | 0 immutable spans zeroed |
| code hash: RudderVault implementation | PASS | 0 immutable spans zeroed |
| code hash: VaultFactory | PASS | 8 immutable spans zeroed |
| code hash: VaultMigrator | PASS | 0 immutable spans zeroed |
| hook owner | PASS | 0xf55ad1AcDd9fE5b307F330ccD4D685A3040fb526 |
| factory hook | PASS | 0xCAF13Fd7043EEd52d8FB5C720197093914c88880 |
| hook factory | PASS | 0x69A341b91B9cb8Ae1964C7A093eF919a7D7B93F6 |
| hook pool manager | PASS | 0x00B036B58a818B1BC34d502D3fE730Db729e62AC |
| registry factory | PASS | 0x69A341b91B9cb8Ae1964C7A093eF919a7D7B93F6 |
| vault price impact cap | PASS | 50 |
| strategy 0 price impact cap | PASS | 50 |
| strategy 1 price impact cap | PASS | 50 |
| strategy 2 price impact cap | PASS | 50 |
| oracle ready after activity | PASS | true |
DEPLOYMENTS_OK: 6 addresses
```

The check prints a pass/fail table and exits non-zero on any failure. It compares the README with the
artifact and, when addresses are present, checks runtime code hashes, hook/registry bindings,
`hook.owner()` against `OWNER`, the `50` bps protocol price-impact cap, the seeded `maxPriceImpactBps`
values in full phase, and `hook.isOracleReady(poolKey)` after activity through
`UNICHAIN_SEPOLIA_RPC_URL`. Immutable slots are zeroed in both the compiled artifact and the on-chain
runtime before hashing, so constructor-bound addresses are ignored. It does not send a transaction.

---

Rendered from commit ref main · [View source](https://github.com/Sendi0011/Rudder/blob/main/docs/DEPLOYMENTS.md)
