pragma circom 2.0.0;

include "../node_modules/circomlib/circuits/poseidon.circom";
include "../node_modules/circomlib/circuits/comparators.circom";
include "../node_modules/circomlib/circuits/bitify.circom";
include "../node_modules/circomlib/circuits/mux1.circom";

/*
 * MerkleSumTreeVerifier
 *
 * Verifies a Merkle Sum Tree inclusion proof. Each internal node hashes
 * Poseidon(leftHash, rightHash, leftSum + rightSum).
 */
template MerkleSumTreeVerifier(DEPTH) {
    signal input leafHash;
    signal input leafSum;
    signal input pathElements[DEPTH];
    signal input pathIndices[DEPTH]; // 0 = leaf is left, 1 = leaf is right
    signal input pathSums[DEPTH];

    signal output computedRoot;
    signal output computedSum;

    signal levelHash[DEPTH + 1];
    signal levelSum[DEPTH + 1];

    levelHash[0] <== leafHash;
    levelSum[0] <== leafSum;

    component hashers[DEPTH];
    component muxHashLeft[DEPTH];
    component muxHashRight[DEPTH];
    component muxSumLeft[DEPTH];
    component muxSumRight[DEPTH];

    for (var i = 0; i < DEPTH; i++) {
        // Pick left/right hash based on path index
        muxHashLeft[i] = Mux1();
        muxHashLeft[i].c[0] <== levelHash[i];
        muxHashLeft[i].c[1] <== pathElements[i];
        muxHashLeft[i].s <== pathIndices[i];

        muxHashRight[i] = Mux1();
        muxHashRight[i].c[0] <== pathElements[i];
        muxHashRight[i].c[1] <== levelHash[i];
        muxHashRight[i].s <== pathIndices[i];

        // Pick left/right sum based on path index
        muxSumLeft[i] = Mux1();
        muxSumLeft[i].c[0] <== levelSum[i];
        muxSumLeft[i].c[1] <== pathSums[i];
        muxSumLeft[i].s <== pathIndices[i];

        muxSumRight[i] = Mux1();
        muxSumRight[i].c[0] <== pathSums[i];
        muxSumRight[i].c[1] <== levelSum[i];
        muxSumRight[i].s <== pathIndices[i];

        // Parent hash = Poseidon(leftHash, rightHash, leftSum + rightSum)
        hashers[i] = Poseidon(3);
        hashers[i].inputs[0] <== muxHashLeft[i].out;
        hashers[i].inputs[1] <== muxHashRight[i].out;
        hashers[i].inputs[2] <== muxSumLeft[i].out + muxSumRight[i].out;

        levelHash[i + 1] <== hashers[i].out;
        levelSum[i + 1] <== muxSumLeft[i].out + muxSumRight[i].out;
    }

    computedRoot <== levelHash[DEPTH];
    computedSum <== levelSum[DEPTH];
}

/*
 * ProofOfReserves — main circuit
 *
 * Proves:
 * 1. User's leaf is in the Merkle Sum Tree (leafHash = Poseidon(userId, balance, salt))
 * 2. Merkle path is valid up to the published root
 * 3. Exchange is solvent (totalAssets >= totalLiabilities)
 * 4. User's balance is non-negative (fits in BALANCE_BITS bits)
 */
template ProofOfReserves(DEPTH, BALANCE_BITS) {
    // Private inputs
    signal input userId;
    signal input userBalance;
    signal input userSalt;
    signal input pathElements[DEPTH];
    signal input pathIndices[DEPTH];
    signal input pathSums[DEPTH];

    // Public inputs
    signal input merkleRoot;
    signal input userBalanceHash;
    signal input totalLiabilities;
    signal input totalAssets;

    // 1. Leaf integrity: hash(userId, balance, salt) must match the public userBalanceHash
    component leafHasher = Poseidon(3);
    leafHasher.inputs[0] <== userId;
    leafHasher.inputs[1] <== userBalance;
    leafHasher.inputs[2] <== userSalt;
    leafHasher.out === userBalanceHash;

    // 2. Merkle path: walk from leaf to root, check root and total sum match
    component merkleVerifier = MerkleSumTreeVerifier(DEPTH);
    merkleVerifier.leafHash <== leafHasher.out;
    merkleVerifier.leafSum <== userBalance;

    for (var i = 0; i < DEPTH; i++) {
        merkleVerifier.pathElements[i] <== pathElements[i];
        merkleVerifier.pathIndices[i] <== pathIndices[i];
        merkleVerifier.pathSums[i] <== pathSums[i];
    }

    merkleVerifier.computedRoot === merkleRoot;
    merkleVerifier.computedSum === totalLiabilities;

    // 3. Solvency: totalAssets >= totalLiabilities
    component solvencyCheck = GreaterEqThan(BALANCE_BITS);
    solvencyCheck.in[0] <== totalAssets;
    solvencyCheck.in[1] <== totalLiabilities;
    solvencyCheck.out === 1;

    // 4. Non-negative balance (range check via Num2Bits)
    component balanceRangeCheck = Num2Bits(BALANCE_BITS);
    balanceRangeCheck.in <== userBalance;

    // Ensure pathIndices are binary
    component indexCheck[DEPTH];
    for (var i = 0; i < DEPTH; i++) {
        indexCheck[i] = Num2Bits(1);
        indexCheck[i].in <== pathIndices[i];
    }
}

// DEPTH=10 supports up to 1024 users, 64-bit balances
component main {public [merkleRoot, userBalanceHash, totalLiabilities, totalAssets]} = ProofOfReserves(10, 64);
