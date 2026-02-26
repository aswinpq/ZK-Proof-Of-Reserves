// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title ProofOfReserves
/// @notice On-chain verifier for ZK Proof-of-Reserves. The exchange publishes periodic
/// snapshots (Merkle root + liabilities + assets + Groth16 proof), and any user can
/// independently verify their balance is included without revealing it.

interface IGroth16Verifier {
    function verifyProof(
        uint[2] calldata _pA,
        uint[2][2] calldata _pB,
        uint[2] calldata _pC,
        uint[4] calldata _pubSignals
    ) external view returns (bool);
}

contract ProofOfReserves {
    IGroth16Verifier public immutable groth16Verifier;
    address public exchange;

    uint256 public merkleRoot;
    uint256 public totalLiabilities;
    uint256 public totalAssets;
    uint256 public snapshotTimestamp;
    uint256 public snapshotCount;

    struct Snapshot {
        uint256 merkleRoot;
        uint256 totalLiabilities;
        uint256 totalAssets;
        uint256 timestamp;
        bytes32 txHash;
    }

    Snapshot[] public snapshots;

    event SnapshotPublished(
        uint256 indexed snapshotId,
        uint256 merkleRoot,
        uint256 totalLiabilities,
        uint256 totalAssets,
        uint256 timestamp
    );

    event ExchangeTransferred(address indexed oldExchange, address indexed newExchange);

    modifier onlyExchange() {
        require(msg.sender == exchange, "Only exchange can call this");
        _;
    }

    constructor(address _verifier, address _exchange) {
        groth16Verifier = IGroth16Verifier(_verifier);
        exchange = _exchange;
    }

    /// @notice Publish a new proof-of-reserves snapshot with ZK proof verification.
    /// @param _merkleRoot   Root hash of the Merkle Sum Tree
    /// @param _liabilities  Total liabilities (sum of all user balances)
    /// @param _assets       Total on-chain assets
    /// @param _proof_a      Groth16 proof component A
    /// @param _proof_b      Groth16 proof component B
    /// @param _proof_c      Groth16 proof component C
    /// @param _userBalanceHash  The leaf hash used during proof generation
    function publishSnapshot(
        uint256 _merkleRoot,
        uint256 _liabilities,
        uint256 _assets,
        uint256[2] calldata _proof_a,
        uint256[2][2] calldata _proof_b,
        uint256[2] calldata _proof_c,
        uint256 _userBalanceHash
    ) external onlyExchange {
        // Public signals order: [merkleRoot, userBalanceHash, totalLiabilities, totalAssets]
        uint[4] memory pubSignals;
        pubSignals[0] = _merkleRoot;
        pubSignals[1] = _userBalanceHash;
        pubSignals[2] = _liabilities;
        pubSignals[3] = _assets;

        require(
            groth16Verifier.verifyProof(_proof_a, _proof_b, _proof_c, pubSignals),
            "Invalid ZK proof"
        );

        merkleRoot = _merkleRoot;
        totalLiabilities = _liabilities;
        totalAssets = _assets;
        snapshotTimestamp = block.timestamp;
        snapshotCount++;

        snapshots.push(Snapshot({
            merkleRoot: _merkleRoot,
            totalLiabilities: _liabilities,
            totalAssets: _assets,
            timestamp: block.timestamp,
            txHash: bytes32(0)
        }));

        emit SnapshotPublished(
            snapshotCount - 1,
            _merkleRoot,
            _liabilities,
            _assets,
            block.timestamp
        );
    }

    /// @notice Publish a snapshot without ZK proof (testing/demo only)
    function publishSnapshotSimple(
        uint256 _merkleRoot,
        uint256 _liabilities,
        uint256 _assets
    ) external onlyExchange {
        merkleRoot = _merkleRoot;
        totalLiabilities = _liabilities;
        totalAssets = _assets;
        snapshotTimestamp = block.timestamp;
        snapshotCount++;

        snapshots.push(Snapshot({
            merkleRoot: _merkleRoot,
            totalLiabilities: _liabilities,
            totalAssets: _assets,
            timestamp: block.timestamp,
            txHash: bytes32(0)
        }));

        emit SnapshotPublished(
            snapshotCount - 1,
            _merkleRoot,
            _liabilities,
            _assets,
            block.timestamp
        );
    }

    function isSolvent() external view returns (bool) {
        return totalAssets >= totalLiabilities;
    }

    /// @notice Solvency ratio in basis points (10000 = 100%)
    function solvencyRatio() external view returns (uint256) {
        if (totalLiabilities == 0) return 10000;
        return (totalAssets * 10000) / totalLiabilities;
    }

    function getSnapshotCount() external view returns (uint256) {
        return snapshots.length;
    }

    function getSnapshot(uint256 index) external view returns (Snapshot memory) {
        require(index < snapshots.length, "Snapshot index out of bounds");
        return snapshots[index];
    }

    function transferExchange(address newExchange) external onlyExchange {
        require(newExchange != address(0), "Invalid address");
        emit ExchangeTransferred(exchange, newExchange);
        exchange = newExchange;
    }
}
