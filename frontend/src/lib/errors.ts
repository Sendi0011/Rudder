import { decodeErrorResult } from "viem";
import { RudderHookAbi } from "@/abis/RudderHook";
import { RudderVaultAbi } from "@/abis/RudderVault";
import { StrategyRegistryAbi } from "@/abis/StrategyRegistry";
import { VaultFactoryAbi } from "@/abis/VaultFactory";
import { VaultMigratorAbi } from "@/abis/VaultMigrator";

export type ContractName =
  | "StrategyRegistry"
  | "VaultFactory"
  | "RudderVault"
  | "VaultMigrator"
  | "RudderHook";

export const ERROR_MESSAGES: Record<string, string> = {
  "StrategyRegistry.FactoryAlreadySet":
    "The factory address is already recorded and cannot be changed.",
  "StrategyRegistry.InvalidParams":
    "One or more of the settings are outside the allowed values.",
  "StrategyRegistry.NavLossFloorTooLow":
    "The proposed loss floor is below the smallest value the registry accepts.",
  "StrategyRegistry.NoPendingChange":
    "There is no queued change waiting to take effect.",
  "StrategyRegistry.NotTighter":
    "The new settings do not narrow the existing limits.",
  "StrategyRegistry.StrategyAlreadyBound":
    "This strategy already has a vault linked to it.",
  "StrategyRegistry.TimelockNotReady":
    "The waiting period for the queued change has not ended.",
  "StrategyRegistry.Unauthorized":
    "This account is not allowed to make this change.",
  "StrategyRegistry.UnknownStrategy":
    "No strategy is registered with this id.",
  "StrategyRegistry.ZeroDailyNavLossBudget":
    "The daily rebalance-loss budget cannot be zero.",
  "StrategyRegistry.DailyNavLossBudgetTooHigh":
    "The daily rebalance-loss budget is above the allowed maximum.",
  "StrategyRegistry.NavLossFloorExceedsBudget":
    "The loss floor is larger than the daily rebalance-loss budget.",

  "VaultFactory.ERC1167FailedCreateClone":
    "The vault could not be created at the expected address.",
  "VaultFactory.HookMismatch":
    "The pool's hook address does not match the hook set by the factory.",
  "VaultFactory.InvalidHook":
    "The hook address supplied for the new vault is not valid.",
  "VaultFactory.InvalidImplementation":
    "The vault implementation address is not valid.",
  "VaultFactory.NotCurator":
    "Only the curator of this strategy can create its vault.",
  "VaultFactory.PoolNotInitialized": "The pool has not been initialized yet.",
  "VaultFactory.UnknownStrategy":
    "The factory could not find a strategy with this id.",

  "RudderVault.AddressEmptyCode":
    "The target address has no contract code to call.",
  "RudderVault.AddressInsufficientBalance":
    "The account does not hold enough of the native token to pay for this transfer.",
  "RudderVault.ERC20InsufficientAllowance":
    "The approved amount for this spender is lower than the amount needed.",
  "RudderVault.ERC20InsufficientBalance":
    "The account's token balance is lower than the amount needed.",
  "RudderVault.ERC20InvalidApprover":
    "The approver address cannot be the zero address.",
  "RudderVault.ERC20InvalidReceiver":
    "The receiver address cannot be the zero address.",
  "RudderVault.ERC20InvalidSender":
    "The sender address cannot be the zero address.",
  "RudderVault.ERC20InvalidSpender":
    "The spender address cannot be the zero address.",
  "RudderVault.FailedInnerCall":
    "A call to another contract failed without a reason.",
  "RudderVault.FeeOnTransferUnsupported":
    "Tokens that take a fee on transfer are not supported by this vault.",
  "RudderVault.InsufficientBalance":
    "The vault does not have enough of the requested token.",
  "RudderVault.IntervalTooShort":
    "Not enough time has passed since the last rebalance. The error reports the last time, the current time, and the minimum wait.",
  "RudderVault.InvalidCenterShift":
    "The requested center shift is larger than the allowed shift.",
  "RudderVault.InvalidInit":
    "The vault was not initialized with the expected values.",
  "RudderVault.InvalidInitialization":
    "This vault cannot be initialized a second time.",
  "RudderVault.InvalidParams":
    "One or more of the settings are outside the allowed values.",
  "RudderVault.InvalidRangeWidth":
    "The requested price range is wider than the allowed range.",
  "RudderVault.LiquidityOverflow":
    "The position's liquidity amount is too large to store.",
  "RudderVault.MinLiquidityLocked":
    "The minimum liquidity must stay locked in the vault and cannot be withdrawn.",
  "RudderVault.NavLossTooLarge":
    "The rebalance would lose more of the fund's value than the allowed limit.",
  "RudderVault.NotCurator": "Only the strategy's curator can make this change.",
  "RudderVault.NotInitializing":
    "This operation is only allowed while the vault is being initialized.",
  "RudderVault.NotPoolManager": "Only the pool manager can make this call.",
  "RudderVault.OracleBad": "The price feed did not return a usable price.",
  "RudderVault.Paused": "The vault is paused, so this action is unavailable.",
  "RudderVault.PriceImpactTooHigh":
    "The trade would change the price more than the allowed limit.",
  "RudderVault.RebalanceOutOfBounds":
    "The new price range is outside the limits set for this strategy.",
  "RudderVault.ReentrancyGuardReentrantCall":
    "A second call entered the contract before the first call finished.",
  "RudderVault.SafeERC20FailedOperation":
    "A token transfer to or from the named token failed.",
  "RudderVault.SettlementMismatch":
    "The amounts owed by the pool do not match the amounts received.",
  "RudderVault.SpotTwapDeviation":
    "The current price differs from the time-weighted price by more than the allowed amount.",
  "RudderVault.TickNotAligned":
    "The price bounds are not aligned with the pool's tick spacing.",
  "RudderVault.TokenNotERC20":
    "The address provided is not a supported token contract.",
  "RudderVault.ZeroAmount": "The amount must be greater than zero.",
  "RudderVault.DailyNavLossBudgetExceeded":
    "The daily rebalance-loss budget is used up. The move is rejected until the bucket refills.",

  "VaultMigrator.AddressEmptyCode":
    "The target address has no contract code to call.",
  "VaultMigrator.AddressInsufficientBalance":
    "The account does not hold enough of the native token to pay for this transfer.",
  "VaultMigrator.FailedInnerCall":
    "A call to another contract failed without a reason.",
  "VaultMigrator.NothingToMigrate":
    "The account has no shares to move from the old vault.",
  "VaultMigrator.ReentrancyGuardReentrantCall":
    "A second call entered the contract before the first call finished.",
  "VaultMigrator.SafeERC20FailedOperation":
    "A token transfer to or from the named token failed.",
  "VaultMigrator.SameVault": "The old vault and the new vault are the same.",

  "RudderHook.FactoryAlreadySet":
    "The vault factory address is already recorded and cannot be changed.",
  "RudderHook.IntervalTooShort":
    "Not enough time has passed since the last price observation. The error includes the last time, the current time, and the minimum wait.",
  "RudderHook.InvalidParams":
    "One or more of the settings are outside the allowed values.",
  "RudderHook.InvalidRangeWidth":
    "The requested price range is wider than the allowed range.",
  "RudderHook.OnlyVault":
    "Only a vault created by the factory can call this function.",
  "RudderHook.Paused": "The hook is paused, so this action is unavailable.",
  "RudderHook.RangeNotAligned":
    "The price bounds do not line up with the pool's tick spacing.",
  "RudderHook.ReentrancyGuardReentrantCall":
    "A second call entered the contract before the first call finished.",
  "RudderHook.Unauthorized": "This account is not allowed to make this change.",
};

const CONTRACT_ABIS = {
  StrategyRegistry: StrategyRegistryAbi,
  VaultFactory: VaultFactoryAbi,
  RudderVault: RudderVaultAbi,
  VaultMigrator: VaultMigratorAbi,
  RudderHook: RudderHookAbi,
} as const;

export function catalogKey(contract: ContractName, name: string): string {
  return `${contract}.${name}`;
}

export function describeError(contract: ContractName, name: string): string {
  return ERROR_MESSAGES[catalogKey(contract, name)] ?? `The contract rejected the transaction because of ${name}.`;
}

export function decodeContractError(
  contract: ContractName,
  data: `0x${string}`,
): string {
  try {
    const decoded = decodeErrorResult({ abi: CONTRACT_ABIS[contract], data });
    return describeError(contract, decoded.errorName);
  } catch {
    return "The transaction was rejected by the contract.";
  }
}

export function allCatalogErrors(): Array<{ contract: ContractName; name: string }> {
  return (Object.keys(CONTRACT_ABIS) as ContractName[]).flatMap((contract) =>
    (CONTRACT_ABIS[contract] as readonly { type: string; name?: unknown }[]).flatMap(
      (entry) =>
        entry.type === "error" && typeof entry.name === "string"
          ? [{ contract, name: entry.name }]
          : [],
    ),
  );
}
