// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Mock verifier that always returns true — for testing only
contract MockVerifier {
    function verifyProof(
        uint[2] calldata /* _pA */,
        uint[2][2] calldata /* _pB */,
        uint[2] calldata /* _pC */,
        uint[4] calldata /* _pubSignals */
    ) external pure returns (bool) {
        return true;
    }
}
