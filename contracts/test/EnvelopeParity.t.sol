// SPDX-License-Identifier: BUSL-1.1
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {Envelope, EnvelopeLib} from "../src/libraries/EnvelopeLib.sol";

library EnvelopeParityHarness {
    function validate(Envelope memory e) internal pure {
        EnvelopeLib.validate(e);
    }

    function isTighter(Envelope memory current, Envelope memory next) internal pure returns (bool) {
        return EnvelopeLib.isTighter(current, next);
    }
}

contract EnvelopeParityTest is Test {
    uint256 internal constant VALID_COUNT = 6;
    uint256 internal constant INVALID_COUNT = 11;
    uint256 internal constant TIGHTER_COUNT = 5;
    uint256 internal constant NOT_TIGHTER_COUNT = 8;

    function _fixturePath() internal view returns (string memory) {
        return string.concat(
            vm.projectRoot(), "/contracts/../frontend/src/lib/__fixtures__/envelope_vectors.json"
        );
    }

    function _enabled() internal view returns (bool) {
        return vm.envOr("WRITE_EVIDENCE", false);
    }

    function _root(string memory group, uint256 index) internal view returns (string memory) {
        return string.concat(".", group, "[", vm.toString(index), "]");
    }

    function _envelope(string memory json, string memory root) internal view returns (Envelope memory e) {
        e = Envelope({
            maxRangeWidth: int24(vm.parseJsonInt(json, string.concat(root, ".maxRangeWidth"))),
            maxCenterShift: int24(vm.parseJsonInt(json, string.concat(root, ".maxCenterShift"))),
            maxTwapDistanceTicks: int24(vm.parseJsonInt(json, string.concat(root, ".maxTwapDistanceTicks"))),
            minRebalanceInterval: uint32(vm.parseJsonUint(json, string.concat(root, ".minRebalanceInterval"))),
            maxPriceImpactBps: uint32(vm.parseJsonUint(json, string.concat(root, ".maxPriceImpactBps"))),
            maxNavLossBps: int24(vm.parseJsonInt(json, string.concat(root, ".maxNavLossBps"))),
            maxDailyNavLossBps: uint32(vm.parseJsonUint(json, string.concat(root, ".maxDailyNavLossBps")))
        });
    }

    function test_ValidVectorsAreAccepted() public {
        if (!_enabled()) return;
        string memory json = vm.readFile(_fixturePath());
        for (uint256 i = 0; i < VALID_COUNT; ++i) {
            string memory root = string.concat(_root("valid", i), ".envelope");
            EnvelopeParityHarness.validate(_envelope(json, root));
        }
    }

    function test_InvalidVectorsRevert() public {
        if (!_enabled()) return;
        string memory json = vm.readFile(_fixturePath());
        for (uint256 i = 0; i < INVALID_COUNT; ++i) {
            string memory root = string.concat(_root("invalid", i), ".envelope");
            vm.expectRevert();
            EnvelopeParityHarness.validate(_envelope(json, root));
        }
    }

    function test_TighterVectorsReturnTrue() public {
        if (!_enabled()) return;
        string memory json = vm.readFile(_fixturePath());
        for (uint256 i = 0; i < TIGHTER_COUNT; ++i) {
            string memory root = _root("tighter", i);
            bool result = EnvelopeParityHarness.isTighter(
                _envelope(json, string.concat(root, ".current")),
                _envelope(json, string.concat(root, ".next"))
            );
            assertTrue(result, string.concat("tighter vector ", vm.toString(i)));
        }
    }

    function test_NotTighterVectorsReturnFalse() public {
        if (!_enabled()) return;
        string memory json = vm.readFile(_fixturePath());
        for (uint256 i = 0; i < NOT_TIGHTER_COUNT; ++i) {
            string memory root = _root("notTighter", i);
            bool result = EnvelopeParityHarness.isTighter(
                _envelope(json, string.concat(root, ".current")),
                _envelope(json, string.concat(root, ".next"))
            );
            assertFalse(result, string.concat("not tighter vector ", vm.toString(i)));
        }
    }
}
