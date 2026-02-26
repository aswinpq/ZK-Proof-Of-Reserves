// Builds a Merkle Sum Tree from user data, generates proofs, and creates a ZK snapshot.
import * as fs from "fs";
import * as path from "path";
import * as snarkjs from "snarkjs";
import { faker } from "@faker-js/faker";
import { buildMerkleSumTree, MerkleSumTree, MerkleProof, padProofForCircuit } from "../lib/merkle-sum-tree";
import { stringToField } from "../lib/poseidon";

const CIRCUIT_DEPTH = 10; // must match the circuit's DEPTH parameter

const BUILD_DIR = path.join(__dirname, "..", "build");
const OUTPUT_DIR = path.join(__dirname, "..", "build", "snapshot");
const CIRCUIT_NAME = "proof_of_reserves";
const WASM_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}_js`, `${CIRCUIT_NAME}.wasm`);
const ZKEY_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}_final.zkey`);

interface UserInput {
    id: string;
    balance: bigint;
}

function generateFakeUsers(count: number): UserInput[] {
    const users: UserInput[] = [];
    for (let i = 0; i < count; i++) {
        users.push({
            id: faker.internet.username() + "_" + i,
            balance: BigInt(Math.floor(Math.random() * 100000) + 100),
        });
    }
    return users;
}

function parseCSV(csvPath: string): UserInput[] {
    const content = fs.readFileSync(csvPath, "utf-8");
    const lines = content.trim().split("\n");
    const users: UserInput[] = [];

    for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(",").map((s) => s.trim());
        if (parts.length >= 2) {
            users.push({
                id: parts[0],
                balance: BigInt(parts[1]),
            });
        }
    }
    return users;
}

async function main() {
    console.log("=== Snapshot Generation ===\n");

    const args = process.argv.slice(2);
    let users: UserInput[];
    let totalAssets: bigint;

    const csvIdx = args.indexOf("--csv");
    const usersIdx = args.indexOf("--users");
    const assetsIdx = args.indexOf("--assets");

    if (csvIdx >= 0 && args[csvIdx + 1]) {
        console.log(`Loading users from CSV: ${args[csvIdx + 1]}`);
        users = parseCSV(args[csvIdx + 1]);
    } else {
        const userCount = usersIdx >= 0 ? parseInt(args[usersIdx + 1]) : 100;
        console.log(`Generating ${userCount} fake users...`);
        users = generateFakeUsers(userCount);
    }

    console.log(`  Users loaded: ${users.length}`);

    let totalLiabilities = 0n;
    for (const u of users) {
        totalLiabilities += u.balance;
    }
    console.log(`  Total liabilities: $${totalLiabilities.toString()}`);

    // Default to 10% surplus if --assets not specified
    totalAssets = assetsIdx >= 0
        ? BigInt(args[assetsIdx + 1])
        : totalLiabilities + BigInt(Math.floor(Number(totalLiabilities) * 0.1));
    console.log(`  Total assets:      $${totalAssets.toString()}`);

    console.log("\nBuilding Merkle Sum Tree...");
    const tree = buildMerkleSumTree(users);
    console.log(`  Tree depth: ${tree.depth}`);
    console.log(`  Root hash:  ${tree.getRoot().toString(16).substring(0, 32)}...`);
    console.log(`  Root sum:   $${tree.getTotalLiabilities().toString()}`);

    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

    const proofDir = path.join(OUTPUT_DIR, "proofs");
    if (!fs.existsSync(proofDir)) fs.mkdirSync(proofDir, { recursive: true });

    console.log("\nGenerating user proofs...");
    const sampleProof = tree.generateProof(users[0].id);

    for (const user of users) {
        const proof = tree.generateProof(user.id);
        const proofJson = serializeProof(proof);
        fs.writeFileSync(
            path.join(proofDir, `${user.id}.json`),
            JSON.stringify(proofJson, null, 2)
        );
    }
    console.log(`  Saved ${users.length} proof files to ${proofDir}`);

    // Generate ZK proof using the first user (for snapshot publication)
    if (fs.existsSync(WASM_FILE) && fs.existsSync(ZKEY_FILE)) {
        console.log("\nGenerating ZK proof...");

        const paddedProof = padProofForCircuit(sampleProof, CIRCUIT_DEPTH);

        const circuitInputs = {
            userId: paddedProof.leaf.userIdField.toString(),
            userBalance: paddedProof.leaf.balance.toString(),
            userSalt: paddedProof.leaf.salt.toString(),
            pathElements: paddedProof.pathElements.map((e) => e.toString()),
            pathIndices: paddedProof.pathIndices.map((i) => i.toString()),
            pathSums: paddedProof.pathSums.map((s) => s.toString()),
            merkleRoot: paddedProof.root.toString(),
            userBalanceHash: paddedProof.leaf.hash.toString(),
            totalLiabilities: paddedProof.totalSum.toString(),
            totalAssets: totalAssets.toString(),
        };

        try {
            const { proof, publicSignals } = await snarkjs.groth16.fullProve(
                circuitInputs,
                WASM_FILE,
                ZKEY_FILE
            );

            console.log("  ZK proof generated successfully!");

            const calldata = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals);
            const calldataParsed = JSON.parse(`[${calldata}]`);

            const snapshotData = {
                merkleRoot: tree.getRoot().toString(),
                totalLiabilities: tree.getTotalLiabilities().toString(),
                totalAssets: totalAssets.toString(),
                proof: {
                    a: calldataParsed[0],
                    b: calldataParsed[1],
                    c: calldataParsed[2],
                    publicSignals: calldataParsed[3],
                },
                userBalanceHash: sampleProof.leaf.hash.toString(),
                timestamp: new Date().toISOString(),
                userCount: users.length,
            };

            fs.writeFileSync(
                path.join(OUTPUT_DIR, "snapshot.json"),
                JSON.stringify(snapshotData, null, 2)
            );
            console.log(`  Snapshot data saved to ${path.join(OUTPUT_DIR, "snapshot.json")}`);
        } catch (err: any) {
            console.log(`  ⚠️ ZK proof generation failed: ${err.message}`);
            console.log("  Run 'npx ts-node scripts/setup.ts' first to generate keys.");
        }
    } else {
        console.log("\n⚠️  Skipping ZK proof generation (keys not found).");
        console.log("  Run 'npx ts-node scripts/setup.ts' first.");
    }

    // Save summary
    const summary = {
        merkleRoot: tree.getRoot().toString(),
        totalLiabilities: tree.getTotalLiabilities().toString(),
        totalAssets: totalAssets.toString(),
        treeDepth: tree.depth,
        userCount: users.length,
        timestamp: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(OUTPUT_DIR, "summary.json"), JSON.stringify(summary, null, 2));

    // Save salt mapping (exchange keeps this secret, delivers individual salts to users)
    const saltMapping: Record<string, string> = {};
    for (const user of users) {
        const leaf = tree.getLeaf(user.id);
        if (leaf) {
            saltMapping[user.id] = leaf.salt.toString();
        }
    }
    fs.writeFileSync(
        path.join(OUTPUT_DIR, "salts.json"),
        JSON.stringify(saltMapping, null, 2)
    );
    console.log("  Salt mapping saved (KEEP SECRET!)");

    console.log("\n=== Snapshot Generation Complete ===\n");
}

function serializeProof(proof: MerkleProof): any {
    return {
        leaf: {
            userId: proof.leaf.userId,
            userIdField: proof.leaf.userIdField.toString(),
            balance: proof.leaf.balance.toString(),
            salt: proof.leaf.salt.toString(),
            hash: proof.leaf.hash.toString(),
            index: proof.leaf.index,
        },
        pathElements: proof.pathElements.map((e) => e.toString()),
        pathIndices: proof.pathIndices,
        pathSums: proof.pathSums.map((s) => s.toString()),
        root: proof.root.toString(),
        totalSum: proof.totalSum.toString(),
    };
}

main().catch((err) => {
    console.error("Snapshot generation failed:", err);
    process.exit(1);
});
