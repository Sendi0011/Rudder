# Frontend

The frontend is a Next.js App Router application. Route sections read on-chain state through wagmi and viem using typed ABIs from `src/abis` and a shared contract layer in `src/lib/contracts`. The routes are `/`, `/vaults`, `/vaults/[id]`, `/deposits`, `/for-curators` (register wizard and console), `/contracts`, `/try`, `/proof`, `/evidence`, and `/docs`. Write actions simulate the transaction before signing and decode known reverts through the error catalog.

## UI foundation

Shared tokens and controls live in `src/ui/tokens.css`, `src/ui/components.css`, and the components exported from `src/ui`. The shell uses those controls for the header, footer, chain status bar, wallet connection, 404 page, and error boundary. Write flows use `src/lib/transactions.ts`, which simulates, signs from the browser wallet, waits for confirmation, records local history, and maps custom errors to plain language. `src/lib/errors.ts` holds 70 messages and a unit test fails when a custom error in the five ABIs has no message.

Deployment blocks and the deployed commit hash are recorded in `contracts/deployments.json` from the receipts listed in `docs/DEPLOYMENTS.md`. The header reads the chain id and latest block; when live reads fail, route data falls back to the recorded snapshot and the status bar names the reason. The standalone `/proof` route reads raw calldata and does not connect a wallet.

## ABI coverage

| Contract | Kind | ABI entry | Mapping |
| --- | --- | --- | --- |
| StrategyRegistry | function | `ALPHA_LOOKBACK()` | not exposed: Protocol constant with no interface display. |
| StrategyRegistry | function | `CHECKPOINT_INTERVAL()` | not exposed: Protocol constant with no interface display. |
| StrategyRegistry | function | `LOOSEN_DELAY()` | not exposed: Protocol constant with no interface display. |
| StrategyRegistry | function | `MAX_CHECKPOINTS()` | not exposed: Protocol constant with no interface display. |
| StrategyRegistry | function | `MAX_LEADERBOARD_PAGE()` | not exposed: Protocol constant with no interface display. |
| StrategyRegistry | function | `alphaAccumulator(uint256)` | internal |
| StrategyRegistry | function | `alphaSamples(uint256)` | not exposed: Checkpoint count with no interface display. |
| StrategyRegistry | function | `applyLoosenEnvelope(uint256)` | ui: /for-curators (console tab): apply loosening |
| StrategyRegistry | function | `checkpointAlpha(uint256,int256)` | internal |
| StrategyRegistry | function | `factory()` | ui: /contracts: address registry |
| StrategyRegistry | function | `getAlpha(uint256)` | ui: /vaults: leaderboard |
| StrategyRegistry | function | `getCurator(uint256)` | ui: /vaults/[id]: header |
| StrategyRegistry | function | `getEnvelope(uint256)` | ui: /for-curators (console tab): envelope form |
| StrategyRegistry | function | `isCurator(uint256,address)` | ui: /for-curators (console tab): access check |
| StrategyRegistry | function | `leaderboard(uint256)` | ui: /vaults: leaderboard |
| StrategyRegistry | function | `leaderboardPage(uint256,uint256)` | ui: /vaults: leaderboard |
| StrategyRegistry | function | `nextStrategyId()` | not exposed: Registration counter with no interface display. |
| StrategyRegistry | function | `owner()` | ui: /contracts: owner admin panel |
| StrategyRegistry | function | `pendingEnvelope(uint256)` | ui: /for-curators (console tab): pending loosening |
| StrategyRegistry | function | `queueLoosenEnvelope(uint256,tuple)` | ui: /for-curators (console tab): queue loosening |
| StrategyRegistry | function | `rankedCount()` | ui: /vaults: leaderboard |
| StrategyRegistry | function | `registerStrategy(tuple)` | ui: /for-curators (register tab): step 2 simulate then sign |
| StrategyRegistry | function | `setFactory(address)` | internal |
| StrategyRegistry | function | `setStrategyVault(uint256,address)` | internal |
| StrategyRegistry | function | `strategies(uint256)` | not exposed: Strategy record duplicated by getEnvelope and getCurator. |
| StrategyRegistry | function | `strategyVault(uint256)` | ui: /for-curators (console tab): bound vault |
| StrategyRegistry | function | `tightenEnvelope(uint256,tuple)` | ui: /for-curators (console tab): tighten envelope |
| StrategyRegistry | event | `AlphaCheckpointed(uint256,int256)` | ui: /vaults/[id]: activity feed |
| StrategyRegistry | event | `EnvelopeLooseningApplied(uint256)` | ui: /for-curators (console tab): apply loosening |
| StrategyRegistry | event | `EnvelopeLooseningQueued(uint256,uint256)` | ui: /for-curators (console tab): queue loosening |
| StrategyRegistry | event | `EnvelopeTightened(uint256)` | ui: /for-curators (console tab): tighten envelope |
| StrategyRegistry | event | `FactorySet(address)` | internal |
| StrategyRegistry | event | `StrategyRegistered(uint256,address)` | ui: /for-curators (register tab): step 2 simulate then sign |
| StrategyRegistry | event | `StrategyVaultBound(uint256,address)` | ui: /for-curators (register tab): step 3 simulate then sign |
| StrategyRegistry | error | `FactoryAlreadySet()` | internal |
| StrategyRegistry | error | `InvalidParams()` | ui: /for-curators (register tab): error catalog |
| StrategyRegistry | error | `NavLossFloorTooLow(int24,int24)` | ui: /for-curators (register tab): error catalog |
| StrategyRegistry | error | `NoPendingChange()` | ui: /for-curators (console tab): error catalog |
| StrategyRegistry | error | `NotTighter()` | ui: /for-curators (console tab): error catalog |
| StrategyRegistry | error | `StrategyAlreadyBound()` | internal |
| StrategyRegistry | error | `TimelockNotReady()` | ui: /for-curators (console tab): error catalog |
| StrategyRegistry | error | `Unauthorized()` | ui: /for-curators (console tab): error catalog |
| StrategyRegistry | error | `UnknownStrategy()` | ui: /for-curators (register tab): error catalog |
| StrategyRegistry | error | `ZeroDailyNavLossBudget()` | ui: /for-curators (register tab): error catalog |
| StrategyRegistry | error | `DailyNavLossBudgetTooHigh(uint32,uint32)` | ui: /for-curators (register tab): error catalog |
| StrategyRegistry | error | `NavLossFloorExceedsBudget(int24,uint32)` | ui: /for-curators (register tab): error catalog |
| VaultFactory | function | `PROTOCOL_MAX_FEE_BPS()` | not exposed: Protocol constant with no interface display. |
| VaultFactory | function | `createVault(uint256,tuple,uint16)` | ui: /for-curators (register tab): step 3 simulate then sign |
| VaultFactory | function | `hook()` | ui: /contracts: address registry |
| VaultFactory | function | `isVault(address)` | internal |
| VaultFactory | function | `poolManager()` | ui: /contracts: address registry |
| VaultFactory | function | `registry()` | ui: /contracts: address registry |
| VaultFactory | function | `vaultCount()` | ui: /vaults: list |
| VaultFactory | function | `vaultImplementation()` | ui: /contracts: address registry |
| VaultFactory | function | `vaultToStrategyId(address)` | not exposed: Vault-to-strategy lookup with no interface display. |
| VaultFactory | function | `vaults(uint256)` | ui: /vaults: list |
| VaultFactory | function | `vaultsLength()` | ui: /vaults: list |
| VaultFactory | event | `VaultCreated(address,uint256,address,tuple)` | ui: /for-curators (register tab): step 3 simulate then sign |
| VaultFactory | error | `ERC1167FailedCreateClone()` | internal |
| VaultFactory | error | `HookMismatch()` | ui: /for-curators (register tab): error catalog |
| VaultFactory | error | `InvalidHook()` | internal |
| VaultFactory | error | `InvalidImplementation()` | internal |
| VaultFactory | error | `NotCurator()` | ui: /for-curators (register tab): error catalog |
| VaultFactory | error | `PoolNotInitialized()` | ui: /for-curators (register tab): error catalog |
| VaultFactory | error | `UnknownStrategy()` | ui: /for-curators (register tab): error catalog |
| RudderVault | function | `MINIMUM_LIQUIDITY()` | not exposed: Protocol constant with no interface display. |
| RudderVault | function | `PROTOCOL_MAX_FEE_BPS()` | not exposed: Protocol constant with no interface display. |
| RudderVault | function | `PROTOCOL_MAX_PRICE_IMPACT_BPS()` | not exposed: Protocol constant with no interface display. |
| RudderVault | function | `TWAP_WINDOW()` | not exposed: Protocol constant with no interface display. |
| RudderVault | function | `allowance(address,address)` | ui: /deposits: deposit drawer |
| RudderVault | function | `approve(address,uint256)` | ui: /deposits: deposit drawer |
| RudderVault | function | `balanceOf(address)` | ui: /deposits: deposit drawer |
| RudderVault | function | `baseHold0PerShare()` | ui: /vaults/[id]: stats |
| RudderVault | function | `baseHold1PerShare()` | ui: /vaults/[id]: stats |
| RudderVault | function | `baseHoldValuePerShare()` | ui: /vaults/[id]: stats |
| RudderVault | function | `baseNavPerShare()` | ui: /vaults/[id]: stats |
| RudderVault | function | `claimFees()` | ui: /for-curators (console tab): claim fees |
| RudderVault | function | `cumulativeAlpha()` | ui: /vaults/[id]: stats |
| RudderVault | function | `curator()` | ui: /vaults/[id]: header |
| RudderVault | function | `currency0()` | ui: /vaults/[id]: header |
| RudderVault | function | `currency1()` | ui: /vaults/[id]: header |
| RudderVault | function | `decimals()` | ui: /vaults/[id]: header |
| RudderVault | function | `deposit(uint256,uint256,address)` | ui: /deposits: deposit drawer |
| RudderVault | function | `factory()` | ui: /contracts: address registry |
| RudderVault | function | `feeCapBps()` | ui: /vaults/[id]: fee settings |
| RudderVault | function | `feeRecipient()` | ui: /vaults/[id]: fee settings |
| RudderVault | function | `holdBasket(address)` | ui: /vaults/[id]: holdings |
| RudderVault | function | `hook()` | ui: /contracts: address registry |
| RudderVault | function | `initialEnvelope()` | ui: /vaults/[id]: mandate |
| RudderVault | function | `initialize(address,address,address,uint256,address,uint16,tuple,tuple)` | internal |
| RudderVault | function | `lastRebalanceTimestamp()` | ui: /vaults/[id]: stats |
| RudderVault | function | `name()` | ui: /vaults/[id]: header |
| RudderVault | function | `oracleBootstrapped()` | ui: /vaults/[id]: status |
| RudderVault | function | `pendingFees0()` | ui: /for-curators (console tab): pending fees |
| RudderVault | function | `pendingFees1()` | ui: /for-curators (console tab): pending fees |
| RudderVault | function | `pokeAlpha()` | ui: /for-curators (console tab): alpha panel |
| RudderVault | function | `poolKey()` | ui: /vaults/[id]: header |
| RudderVault | function | `poolManager()` | ui: /contracts: address registry |
| RudderVault | function | `positionLiquidity()` | ui: /vaults/[id]: holdings |
| RudderVault | function | `rangeSet()` | ui: /vaults/[id]: status |
| RudderVault | function | `rebalance(int24,int24)` | ui: /for-curators (console tab): rebalance planner |
| RudderVault | function | `registry()` | ui: /contracts: address registry |
| RudderVault | function | `strategyId()` | ui: /vaults/[id]: header |
| RudderVault | function | `symbol()` | ui: /vaults/[id]: header |
| RudderVault | function | `tickLower()` | ui: /vaults/[id]: mandate |
| RudderVault | function | `tickUpper()` | ui: /vaults/[id]: mandate |
| RudderVault | function | `totalAssetsValue()` | ui: /vaults/[id]: stats |
| RudderVault | function | `totalHold()` | ui: /vaults/[id]: holdings |
| RudderVault | function | `totalSupply()` | ui: /vaults/[id]: stats |
| RudderVault | function | `transfer(address,uint256)` | ui: /deposits: withdraw drawer |
| RudderVault | function | `transferFrom(address,address,uint256)` | ui: /deposits: migrate drawer |
| RudderVault | function | `twapSqrtPrice()` | ui: /vaults/[id]: stats |
| RudderVault | function | `unlockCallback(bytes)` | internal |
| RudderVault | function | `withdraw(uint256,address)` | ui: /deposits: withdraw drawer |
| RudderVault | event | `AlphaPoked(address,int256)` | ui: /vaults/[id]: activity feed |
| RudderVault | event | `Approval(address,address,uint256)` | ui: /deposits: approval state |
| RudderVault | event | `Deposit(address,address,uint256,uint256,uint256)` | ui: /deposits: activity feed |
| RudderVault | event | `FeesClaimed(address,uint256,uint256)` | ui: /vaults/[id]: activity feed |
| RudderVault | event | `Initialized(uint64)` | internal |
| RudderVault | event | `Rebalance(uint256,int24,int24,uint128)` | ui: /vaults/[id]: history |
| RudderVault | event | `Transfer(address,address,uint256)` | ui: /deposits: share balance |
| RudderVault | event | `Withdraw(address,address,uint256,uint256,uint256,uint256,uint256)` | ui: /deposits: activity feed |
| RudderVault | error | `AddressEmptyCode(address)` | internal |
| RudderVault | error | `AddressInsufficientBalance(address)` | internal |
| RudderVault | error | `ERC20InsufficientAllowance(address,uint256,uint256)` | ui: /deposits: deposit drawer |
| RudderVault | error | `ERC20InsufficientBalance(address,uint256,uint256)` | ui: /deposits: deposit drawer |
| RudderVault | error | `ERC20InvalidApprover(address)` | internal |
| RudderVault | error | `ERC20InvalidReceiver(address)` | internal |
| RudderVault | error | `ERC20InvalidSender(address)` | internal |
| RudderVault | error | `ERC20InvalidSpender(address)` | internal |
| RudderVault | error | `FailedInnerCall()` | internal |
| RudderVault | error | `FeeOnTransferUnsupported()` | ui: /deposits: deposit drawer |
| RudderVault | error | `InsufficientBalance()` | ui: /deposits: withdraw drawer |
| RudderVault | error | `IntervalTooShort(uint256,uint256,uint256)` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `InvalidCenterShift(int24,int24)` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `InvalidInit()` | internal |
| RudderVault | error | `InvalidInitialization()` | internal |
| RudderVault | error | `InvalidParams()` | ui: /for-curators (register tab): error catalog |
| RudderVault | error | `InvalidRangeWidth(int24,int24)` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `LiquidityOverflow()` | internal |
| RudderVault | error | `MinLiquidityLocked()` | ui: /deposits: deposit drawer |
| RudderVault | error | `NavLossTooLarge(int24,int24)` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `NotCurator()` | ui: /for-curators (console tab): error catalog |
| RudderVault | error | `NotInitializing()` | internal |
| RudderVault | error | `NotPoolManager()` | internal |
| RudderVault | error | `OracleBad()` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `Paused()` | ui: /deposits: deposit drawer |
| RudderVault | error | `PriceImpactTooHigh(uint32,uint32)` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `RebalanceOutOfBounds()` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `ReentrancyGuardReentrantCall()` | internal |
| RudderVault | error | `SafeERC20FailedOperation(address)` | internal |
| RudderVault | error | `SettlementMismatch()` | internal |
| RudderVault | error | `SpotTwapDeviation()` | ui: /deposits: deposit drawer |
| RudderVault | error | `TickNotAligned()` | ui: /vaults/[id]: error catalog |
| RudderVault | error | `TokenNotERC20()` | internal |
| RudderVault | error | `ZeroAmount()` | ui: /deposits: deposit drawer |
| RudderVault | function | `lossBucket()` | ui: /for-curators (console tab): loss bucket panel |
| RudderVault | function | `lastBucketUpdate()` | ui: /for-curators (console tab): loss bucket panel |
| RudderVault | event | `LossBucketUpdated(uint256,uint256,uint256)` | ui: /for-curators (console tab): loss bucket panel |
| RudderVault | error | `DailyNavLossBudgetExceeded(uint256,uint256,uint256)` | ui: /for-curators (console tab): loss bucket panel |
| VaultMigrator | function | `migrate(address,address)` | ui: /deposits: migrate drawer |
| VaultMigrator | event | `Migrated(address,address,address,uint256,uint256,uint256)` | ui: /deposits: activity feed |
| VaultMigrator | error | `AddressEmptyCode(address)` | internal |
| VaultMigrator | error | `AddressInsufficientBalance(address)` | internal |
| VaultMigrator | error | `FailedInnerCall()` | internal |
| VaultMigrator | error | `NothingToMigrate()` | ui: /deposits: migrate drawer |
| VaultMigrator | error | `ReentrancyGuardReentrantCall()` | internal |
| VaultMigrator | error | `SafeERC20FailedOperation(address)` | internal |
| VaultMigrator | error | `SameVault()` | ui: /deposits: migrate drawer |
| RudderHook | function | `CAPACITY()` | not exposed: Protocol constant with no interface display. |
| RudderHook | function | `MAX_OBSERVATION_AGE()` | not exposed: Protocol constant with no interface display. |
| RudderHook | function | `MIN_OBSERVATIONS()` | not exposed: Protocol constant with no interface display. |
| RudderHook | function | `TWAP_WINDOW()` | not exposed: Protocol constant with no interface display. |
| RudderHook | function | `afterAddLiquidity(address,tuple,tuple,int256,int256,bytes)` | internal |
| RudderHook | function | `afterDonate(address,tuple,uint256,uint256,bytes)` | internal |
| RudderHook | function | `afterInitialize(address,tuple,uint160,int24)` | internal |
| RudderHook | function | `afterRemoveLiquidity(address,tuple,tuple,int256,int256,bytes)` | internal |
| RudderHook | function | `afterSwap(address,tuple,tuple,int256,bytes)` | internal |
| RudderHook | function | `beforeAddLiquidity(address,tuple,tuple,bytes)` | internal |
| RudderHook | function | `beforeDonate(address,tuple,uint256,uint256,bytes)` | internal |
| RudderHook | function | `beforeInitialize(address,tuple,uint160)` | internal |
| RudderHook | function | `beforeRemoveLiquidity(address,tuple,tuple,bytes)` | internal |
| RudderHook | function | `beforeSwap(address,tuple,tuple,bytes)` | internal |
| RudderHook | function | `consult(tuple,uint32)` | internal |
| RudderHook | function | `getHookPermissions()` | internal |
| RudderHook | function | `getLastObservation(tuple)` | internal |
| RudderHook | function | `isOracleReady(tuple)` | internal |
| RudderHook | function | `observationCount(tuple)` | not exposed: Observation count with no interface display. |
| RudderHook | function | `owner()` | ui: /contracts: owner admin panel |
| RudderHook | function | `paused()` | ui: /contracts: owner admin panel |
| RudderHook | function | `poolManager()` | ui: /contracts: address registry |
| RudderHook | function | `setPaused(bool)` | ui: /contracts: owner admin panel |
| RudderHook | function | `setVaultFactory(address)` | internal |
| RudderHook | function | `vaultFactory()` | ui: /contracts: address registry |
| RudderHook | error | `FactoryAlreadySet()` | internal |
| RudderHook | error | `IntervalTooShort(uint256,uint256,uint256)` | not exposed: Library guard already surfaced by a mapped validation rule. |
| RudderHook | error | `InvalidParams()` | ui: /for-curators (console tab): error catalog |
| RudderHook | error | `InvalidRangeWidth(int24,int24)` | not exposed: Library guard already surfaced by a mapped validation rule. |
| RudderHook | error | `OnlyVault()` | internal |
| RudderHook | error | `Paused()` | ui: /deposits: deposit drawer |
| RudderHook | error | `RangeNotAligned()` | not exposed: Library guard already surfaced by a mapped validation rule. |
| RudderHook | error | `ReentrancyGuardReentrantCall()` | internal |
| RudderHook | error | `Unauthorized()` | internal |

`node scripts/abi-coverage.mjs` regenerates the audit output from the checked-in ABIs and prints the coverage table; `node scripts/abi-coverage.mjs --generate` rewrites `abi-coverage.json` with default entries. The Vitest coverage test fails if a generated ABI entry is missing from the map.
