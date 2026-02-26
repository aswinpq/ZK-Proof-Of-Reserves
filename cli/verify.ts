#!/usr/bin/env node
// CLI tool for users to verify their balance is included in the proof of reserves
import { Command } from "commander";
import * as fs from "fs";
import * as path from "path";
import { ethers } from "ethers";
import { poseidonHash3, stringToField } from "../lib/poseidon";
import { MerkleSumTree, MerkleProof } from "../lib/merkle-sum-tree";

const program = new Command();

program
    .name("verify-reserves")
    .description("Verify your balance is included in the exchange proof of reserves")
    .version("1.0.0")
    .requiredOption("--user-id <id>", "Your user ID")
    .requiredOption("--balance <amount>", "Your balance in USD (integer)")
    .requiredOption("--salt <salt>", "Your unique salt (provided by exchange)")
    .option("--proof-file <path>", "Path to your Merkle proof JSON file")
    .option("--contract <address>", "ProofOfReserves contract address")
    .option("--rpc-url <url>", "Ethereum RPC URL", "http://localhost:8545")
    .parse(process.argv);

const opts = program.opts();

async function main() {
    console.log("\n🔐 ZK Proof-of-Reserves User Verification\n");
    console.log("─".repeat(50));

    const userId = opts.userId as string;
    const balance = BigInt(opts.balance);
    const saltStr = opts.salt as string;
    const salt = stringToField(saltStr);

    // Recompute leaf hash from user credentials
    const userIdField = stringToField(userId);
    const leafHash = poseidonHash3(userIdField, balance, salt);
    console.log(`\n📋 User ID:    ${userId}`);
    console.log(`💰 Balance:    $${balance.toString()}`);
    console.log(`🔑 Leaf Hash:  ${leafHash.toString(16).substring(0, 16)}...`);

    // Verify Merkle proof if a proof file was provided
    let proofVerified = false;
    let proofData: any = null;

    if (opts.proofFile) {
        console.log(`\n📁 Loading proof from ${opts.proofFile}...`);
        try {
            const raw = fs.readFileSync(opts.proofFile, "utf-8");
            proofData = JSON.parse(raw);

            const proof: MerkleProof = {
                leaf: {
                    userId: proofData.leaf.userId,
                    userIdField: BigInt(proofData.leaf.userIdField),
                    balance: BigInt(proofData.leaf.balance),
                    salt: BigInt(proofData.leaf.salt),
                    hash: BigInt(proofData.leaf.hash),
                    index: proofData.leaf.index,
                },
                pathElements: proofData.pathElements.map((e: string) => BigInt(e)),
                pathIndices: proofData.pathIndices,
                pathSums: proofData.pathSums.map((s: string) => BigInt(s)),
                root: BigInt(proofData.root),
                totalSum: BigInt(proofData.totalSum),
            };

            if (proof.leaf.hash !== leafHash) {
                console.log("❌ Leaf hash mismatch! Your credentials don't match the proof.");
                process.exit(1);
            }

            proofVerified = MerkleSumTree.verifyProof(proof);

            if (proofVerified) {
                console.log("✅ Your balance is included in the reserves proof");
                console.log(`   Merkle Root: ${proof.root.toString(16).substring(0, 16)}...`);
                console.log(`   Total Liabilities: $${proof.totalSum.toString()}`);
            } else {
                console.log("❌ Merkle proof verification FAILED");
                console.log("   Your balance may not be correctly included in the tree.");
                process.exit(1);
            }
        } catch (err: any) {
            console.log(`❌ Error reading proof file: ${err.message}`);
            process.exit(1);
        }
    }

    // Check on-chain status if contract address was provided
    if (opts.contract) {
        console.log(`\n🌐 Checking on-chain contract at ${opts.contract}...`);
        try {
            const provider = new ethers.JsonRpcProvider(opts.rpcUrl);
            const contractABI = [
                "function merkleRoot() view returns (uint256)",
                "function totalLiabilities() view returns (uint256)",
                "function totalAssets() view returns (uint256)",
                "function snapshotTimestamp() view returns (uint256)",
                "function isSolvent() view returns (bool)",
                "function solvencyRatio() view returns (uint256)",
            ];

            const contract = new ethers.Contract(opts.contract, contractABI, provider);

            const [onChainRoot, liabilities, assets, timestamp, solvent, ratio] =
                await Promise.all([
                    contract.merkleRoot(),
                    contract.totalLiabilities(),
                    contract.totalAssets(),
                    contract.snapshotTimestamp(),
                    contract.isSolvent(),
                    contract.solvencyRatio(),
                ]);

            if (proofData && BigInt(onChainRoot) === BigInt(proofData.root)) {
                console.log("✅ On-chain Merkle root matches your proof");
            } else if (proofData) {
                console.log("⚠️  On-chain root doesn't match your proof (snapshot may have changed)");
            }

            if (solvent) {
                console.log("✅ Exchange is solvent (assets ≥ liabilities)");
            } else {
                console.log("❌ WARNING: Exchange is NOT solvent!");
            }

            const snapshotDate = new Date(Number(timestamp) * 1000);
            console.log(`✅ Snapshot taken: ${snapshotDate.toISOString()}`);
            console.log(`   Total Assets:      $${assets.toString()}`);
            console.log(`   Total Liabilities: $${liabilities.toString()}`);
            console.log(`   Solvency Ratio:    ${(Number(ratio) / 100).toFixed(2)}%`);
        } catch (err: any) {
            console.log(`⚠️  Could not connect to contract: ${err.message}`);
        }
    }

    console.log("\n─".repeat(50));
    console.log("🔒 Your balance was NOT revealed to anyone.");
    console.log("   Only the hash of your credentials was used for verification.\n");
}

main().catch((err) => {
    console.error("Verification failed:", err.message);
    process.exit(1);
});
