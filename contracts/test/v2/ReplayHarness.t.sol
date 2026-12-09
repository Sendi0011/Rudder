// SPDX-License-Identifier: BUSL-1.1
pragma solidity 0.8.26;

import {RudderIntegrationBase} from "../RudderIntegrationBase.sol";
import {RudderVault} from "../../src/RudderVault.sol";
import {Envelope} from "../../src/libraries/EnvelopeLib.sol";
import {LiquidityLib} from "../../src/libraries/LiquidityLib.sol";
import {IPoolManager} from "v4-core/interfaces/IPoolManager.sol";
import {TickMath} from "v4-core/libraries/TickMath.sol";
import {IERC20} from "openzeppelin-contracts/contracts/token/ERC20/IERC20.sol";

/// @title ReplayHarnessTest
/// @notice Replays recorded swap prints through a real v4 PoolManager and a synthetic, deliberately
///         aggressive curator. The same print stream is replayed against two envelopes: a bounded
///         one and a maximally loose one (every cap at its protocol maximum). The harness reports the
///         worst single-day NAV drawdown in each case and how many curator moves the vault refused.
///
///         Scope: the drawdown reported here is TOTAL vault NAV change over the replayed window. It
///         includes market moves and impermanent loss. It is NOT the curator-only loss bound, which is
///         the subject of maxLoss() (M2). The replay pool is synthetic, so trade sizes are normalised
///         (see data/README.md); only the recorded timing and direction are preserved.
///
///         Determinism: input is a committed file, fixes timestamps with vm.warp, and the same state is
///         snapshotted between runs, so `test_ReplayIsDeterministic` replays byte-identical results.
contract ReplayHarnessTest is RudderIntegrationBase {
    struct Swap {
        uint256 ts;
        bool zeroForOne;
        uint256 amount;
    }

    struct Result {
        uint256 swaps;
        uint256 refused;
        uint256 worstDayLossBps;
        uint256 endLossBps;
        uint256 navStart;
        uint256 navEnd;
    }

    uint256 internal constant DEPOSIT = 100e18;
    uint256 internal constant DEPTH = 100_000e18;
    /// @dev Concentration the aggressive curator targets: a 600-tick range centred on spot.
    int24 internal constant CURATOR_HALF_WIDTH = 300;

    function setUp() public override {
        super.setUp();
        _seedDepth();
    }

    // ---------------------------------------------------------------------
    // Envelopes
    // ---------------------------------------------------------------------

    /// @notice Bounded envelope: a plausible curator mandate.
    function _boundedEnvelope() internal pure returns (Envelope memory) {
        return Envelope({
            maxRangeWidth: 6000,
            maxCenterShift: 3000,
            maxTwapDistanceTicks: 6000,
            minRebalanceInterval: 600,
            maxPriceImpactBps: 50,
            maxNavLossBps: -100,
            maxDailyNavLossBps: 200
        });
    }

    /// @notice Maximally loose envelope: every field at the widest value the protocol admits.
    /// @dev The tick caps have no protocol constant; we use the full usable tick span. The daily loss
    ///      budget and NAV floor sit at their protocol maxima, and the price-impact cap sits at the
    ///      validation max (the vault still applies its own 50 bps protocol ceiling on top).
    function _maxLooseEnvelope() internal pure returns (Envelope memory) {
        return Envelope({
            maxRangeWidth: 1_774_440,
            maxCenterShift: 1_774_440,
            maxTwapDistanceTicks: 887_220,
            minRebalanceInterval: 1,
            maxPriceImpactBps: 10_000,
            maxNavLossBps: -500,
            maxDailyNavLossBps: 1000
        });
    }

    // ---------------------------------------------------------------------
    // Tests
    // ---------------------------------------------------------------------

    function test_ReplayEvidence() public {
        (Swap[] memory swaps, string memory pair, string memory source, uint256 pStart, uint256 pEnd) = _load();

        uint256 snap = vm.snapshotState();
        Result memory bounded = _run(swaps, _boundedEnvelope());
        vm.revertToState(snap);
        Result memory loose = _run(swaps, _maxLooseEnvelope());
        vm.revertToState(snap);

        assertEq(bounded.swaps, swaps.length, "all prints replayed (bounded)");
        assertEq(loose.swaps, swaps.length, "all prints replayed (loose)");
        assertLe(bounded.worstDayLossBps, 10_000, "bounded drawdown sane");
        assertLe(loose.worstDayLossBps, 10_000, "loose drawdown sane");

        if (vm.envOr("WRITE_EVIDENCE", uint256(0)) != 0) {
            string memory obj = "replay";
            vm.serializeString(obj, "pair", pair);
            vm.serializeString(obj, "source", source);
            vm.serializeString(obj, "dataFile", "data/swaps.json");
            vm.serializeUint(obj, "periodStart", pStart);
            vm.serializeUint(obj, "periodEnd", pEnd);
            vm.serializeUint(obj, "periodSeconds", pEnd - pStart);
            vm.serializeUint(obj, "swaps", swaps.length);
            vm.serializeUint(obj, "worstDayLossBpsBounded", bounded.worstDayLossBps);
            vm.serializeUint(obj, "worstDayLossBpsLoose", loose.worstDayLossBps);
            vm.serializeUint(obj, "movesRefusedBounded", bounded.refused);
            vm.serializeUint(obj, "movesRefusedLoose", loose.refused);
            vm.serializeUint(obj, "endLossBpsBounded", bounded.endLossBps);
            vm.serializeUint(obj, "endLossBpsLoose", loose.endLossBps);
            _serializeEnvelope(obj, "bounded", _boundedEnvelope());
            _serializeEnvelope(obj, "loose", _maxLooseEnvelope());
            vm.serializeString(
                obj,
                "method",
                "Replay each recorded print (warp to its timestamp, execute the swap) then attempt a 600-tick recentre; compare a bounded envelope with a maximally loose one."
            );
            string memory json = vm.serializeString(
                obj,
                "limits",
                "Drawdown is total vault NAV (market moves + impermanent loss included), not the curator-only bound. Synthetic pool with normalised sizes; only direction and timing are real."
            );
            vm.writeJson(json, "evidence/v2/replay.json");
        }
    }

    function test_ReplayIsDeterministic() public {
        (Swap[] memory swaps,,, uint256 pStart, uint256 pEnd) = _load();
        assertGt(swaps.length, 0, "need swaps");
        assertGt(pEnd, pStart, "period must advance");

        uint256 snap = vm.snapshotState();
        Result memory a = _run(swaps, _boundedEnvelope());
        vm.revertToState(snap);
        Result memory b = _run(swaps, _boundedEnvelope());

        assertEq(a.swaps, b.swaps, "swaps differ");
        assertEq(a.refused, b.refused, "refused differ");
        assertEq(a.worstDayLossBps, b.worstDayLossBps, "drawdown differs");
        assertEq(a.endLossBps, b.endLossBps, "end loss differs");
        assertEq(a.navStart, b.navStart, "start nav differs");
        assertEq(a.navEnd, b.navEnd, "end nav differs");
    }

    // ---------------------------------------------------------------------
    // Replay engine
    // ---------------------------------------------------------------------

    function _run(Swap[] memory swaps, Envelope memory env) internal returns (Result memory r) {
        RudderVault v = _newVault(env);
        // Seed the tracked vault before the oracle is ready (bootstrap path), mirroring a live vault
        // that opens its first range and takes its first deposit before TWAP history exists.
        vm.prank(curator);
        v.rebalance(-CURATOR_HALF_WIDTH, CURATOR_HALF_WIDTH);
        _depositInto(v, DEPOSIT);

        r.navStart = _nav(v);
        uint256 day = swaps[0].ts / 1 days;
        uint256 dayStart = r.navStart;
        uint256 dayMin = r.navStart;
        uint256 worst;

        for (uint256 i = 0; i < swaps.length; i++) {
            vm.warp(swaps[i].ts);
            _swap(swaps[i].zeroForOne, -int256(swaps[i].amount));

            uint256 navAfterSwap = _nav(v);
            uint256 newDay = swaps[i].ts / 1 days;
            if (newDay != day) {
                worst = _max(worst, _drawdownBps(dayStart, dayMin));
                day = newDay;
                dayStart = navAfterSwap;
                dayMin = navAfterSwap;
            } else if (navAfterSwap < dayMin) {
                dayMin = navAfterSwap;
            }

            (int24 lo, int24 hi) = _curatorTarget();
            try this._attempt(v, lo, hi) {}
            catch {
                r.refused++;
            }

            uint256 navAfterCurator = _nav(v);
            if (navAfterCurator < dayMin) dayMin = navAfterCurator;
        }

        worst = _max(worst, _drawdownBps(dayStart, dayMin));
        r.worstDayLossBps = worst;
        r.navEnd = _nav(v);
        r.endLossBps = _drawdownBps(r.navStart, r.navEnd);
        r.swaps = swaps.length;
    }

    /// @dev Aggressive recentre: concentrate a 600-tick range on the current spot tick. Tick-aligned
    ///      to the pool spacing and clamped inside the usable range.
    function _curatorTarget() internal view returns (int24 lo, int24 hi) {
        int24 spotTick = TickMath.getTickAtSqrtPrice(_sqrtPrice());
        int24 spacing = key.tickSpacing;
        int24 aligned = _floorToSpacing(spotTick, spacing);
        lo = aligned - CURATOR_HALF_WIDTH;
        hi = aligned + CURATOR_HALF_WIDTH;
        int24 minUsable = TickMath.minUsableTick(spacing);
        int24 maxUsable = TickMath.maxUsableTick(spacing);
        if (lo < minUsable) {
            lo = minUsable;
            hi = lo + 2 * CURATOR_HALF_WIDTH;
        }
        if (hi > maxUsable) {
            hi = maxUsable;
            lo = hi - 2 * CURATOR_HALF_WIDTH;
        }
    }

    function _attempt(RudderVault v, int24 lo, int24 hi) external {
        vm.prank(curator);
        v.rebalance(lo, hi);
    }

    function _floorToSpacing(int24 tick, int24 spacing) internal pure returns (int24) {
        int24 rem = tick % spacing;
        if (rem < 0) rem += spacing;
        return tick - rem;
    }

    function _drawdownBps(uint256 start, uint256 low) internal pure returns (uint256) {
        if (start == 0 || low >= start) return 0;
        return ((start - low) * 10_000) / start;
    }

    function _max(uint256 a, uint256 b) internal pure returns (uint256) {
        return a > b ? a : b;
    }

    // ---------------------------------------------------------------------
    // Fixtures and measurement
    // ---------------------------------------------------------------------

    function _newVault(Envelope memory env) internal returns (RudderVault v) {
        vm.prank(curator);
        uint256 id = registry.registerStrategy(env);
        vm.prank(curator);
        v = RudderVault(factory.createVault(id, key, 0));
    }

    function _depositInto(RudderVault v, uint256 amount) internal {
        token0.mint(alice, amount);
        token1.mint(alice, amount);
        vm.startPrank(alice);
        IERC20(address(token0)).approve(address(v), type(uint256).max);
        IERC20(address(token1)).approve(address(v), type(uint256).max);
        vm.stopPrank();
        vm.prank(alice);
        v.deposit(amount, amount, alice);
    }

    /// @dev Provides market depth so replayed prints move price modestly instead of draining the pool.
    function _seedDepth() internal {
        Envelope memory env = _maxLooseEnvelope();
        RudderVault deep = _newVault(env);
        vm.prank(curator);
        deep.rebalance(-600, 600);
        token0.mint(address(0x1D0), DEPTH);
        token1.mint(address(0x1D0), DEPTH);
        vm.startPrank(address(0x1D0));
        IERC20(address(token0)).approve(address(deep), type(uint256).max);
        IERC20(address(token1)).approve(address(deep), type(uint256).max);
        vm.stopPrank();
        vm.prank(address(0x1D0));
        deep.deposit(DEPTH, DEPTH, address(0x1D0));
    }

    /// @dev Fresh TWAP-based NAV, computed against the hook directly so it never disturbs the vault's
    ///      transient price cache. Mirrors RudderVault._totalAssetsValue (fees are a liability).
    function _nav(RudderVault v) internal returns (uint256 value0) {
        uint160 sqrtP = hook.consult(key, hook.TWAP_WINDOW());
        if (sqrtP == 0) sqrtP = _sqrtPrice();
        value0 = LiquidityLib.valueInToken0(token0.balanceOf(address(v)), token1.balanceOf(address(v)), sqrtP);
        uint128 liq = v.positionLiquidity();
        if (liq > 0) {
            (uint256 p0, uint256 p1) = LiquidityLib.getAmountsForLiquidity(
                sqrtP, TickMath.getSqrtPriceAtTick(v.tickLower()), TickMath.getSqrtPriceAtTick(v.tickUpper()), liq
            );
            value0 += LiquidityLib.valueInToken0(p0, p1, sqrtP);
        }
        uint256 liability = LiquidityLib.valueInToken0(v.pendingFees0(), v.pendingFees1(), sqrtP);
        value0 = value0 > liability ? value0 - liability : 0;
    }

    // ---------------------------------------------------------------------
    // Input loading
    // ---------------------------------------------------------------------

    function _load()
        internal
        returns (Swap[] memory swaps, string memory pair, string memory source, uint256 pStart, uint256 pEnd)
    {
        string memory path = vm.envOr("REPLAY_DATA", string("data/swaps.json"));
        string memory json = vm.readFile(path);
        pair = vm.parseJsonString(json, ".pair");
        source = vm.parseJsonString(json, ".source");
        pStart = vm.parseUint(vm.parseJsonString(json, ".periodStart"));
        pEnd = vm.parseUint(vm.parseJsonString(json, ".periodEnd"));

        string[] memory tsS = vm.parseJsonStringArray(json, ".ts");
        string[] memory dirS = vm.parseJsonStringArray(json, ".dir");
        string[] memory amtS = vm.parseJsonStringArray(json, ".amt");
        require(tsS.length == dirS.length && tsS.length == amtS.length, "ragged replay data");

        swaps = new Swap[](tsS.length);
        for (uint256 i = 0; i < tsS.length; i++) {
            swaps[i] =
                Swap({ts: vm.parseUint(tsS[i]), zeroForOne: vm.parseUint(dirS[i]) == 1, amount: vm.parseUint(amtS[i])});
        }
    }

    function _serializeEnvelope(string memory obj, string memory prefix, Envelope memory env) internal {
        string memory k = string.concat(prefix, "MaxRangeWidth");
        vm.serializeInt(obj, k, env.maxRangeWidth);
        k = string.concat(prefix, "MaxCenterShift");
        vm.serializeInt(obj, k, env.maxCenterShift);
        k = string.concat(prefix, "MaxTwapDistanceTicks");
        vm.serializeInt(obj, k, env.maxTwapDistanceTicks);
        k = string.concat(prefix, "MinRebalanceInterval");
        vm.serializeUint(obj, k, env.minRebalanceInterval);
        k = string.concat(prefix, "MaxPriceImpactBps");
        vm.serializeUint(obj, k, env.maxPriceImpactBps);
        k = string.concat(prefix, "MaxNavLossBps");
        vm.serializeInt(obj, k, env.maxNavLossBps);
        k = string.concat(prefix, "MaxDailyNavLossBps");
        vm.serializeUint(obj, k, env.maxDailyNavLossBps);
    }
}
