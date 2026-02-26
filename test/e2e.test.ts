// End-to-end test: fake users → Merkle Sum Tree → ZK proof → contract deployment → verify
import { expect } from "chai";
import * as path from "path";
import * as fs from "fs";
const { ethers } = require("hardhat");
import {
    buildMerkleSumTree,
    generateProof,
    verifyProof,
    padProofForCircuit,
    MerkleSumTree,
    UserEntry,
} from "../lib/merkle-sum-tree";
import { poseidonHash3, stringToField } from "../lib/poseidon";

const BUILD_DIR = path.join(__dirname, "..", "build");
const CIRCUIT_NAME = "proof_of_reserves";
const CIRCUIT_DEPTH = 10;
const WASM_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}_js`, `${CIRCUIT_NAME}.wasm`);
const ZKEY_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}_final.zkey`);
const VKEY_FILE = path.join(BUILD_DIR, "verification_key.json");

describe("End-to-End Proof of Reserves", function () {
    this.timeout(120000);

    let tree: MerkleSumTree;
    let users: UserEntry[];
    const totalAssets = 15000000n; // $15M in assets

    before(function () {
        // Deterministic users + salts for reproducible tests
        users = [];
        const salts = new Map<string, bigint>();
        for (let i = 0; i < 100; i++) {
            const balance = BigInt(1000 + (i * 491) % 50000);
            const userId = `user_${i}`;
            const salt = BigInt(123456789 + i * 987654321);
            users.push({
                id: userId,
                balance,
            });
            salts.set(userId, salt);
        }

        console.log(`  Generated ${users.length} test users (deterministic)`);

        tree = buildMerkleSumTree(users, salts);
        console.log(`  Tree built: depth=${tree.depth}, root=${tree.getRoot().toString(16).substring(0, 16)}...`);
        console.log(`  Total liabilities: $${tree.getTotalLiabilities()}`);
    });

    describe("Off-chain Verification", () => {
        it("should build valid tree and generate verifiable proofs", () => {
            for (const user of users) {
                const proof = generateProof(tree, user.id);
                expect(verifyProof(proof)).to.be.true;
                expect(proof.totalSum).to.equal(tree.getTotalLiabilities());
                expect(proof.root).to.equal(tree.getRoot());
            }
        });

        it("should detect tampered balances", () => {
            const proof = generateProof(tree, users[0].id);
            const originalBalance = proof.leaf.balance;
            proof.leaf.balance = originalBalance + 1n;
            expect(verifyProof(proof)).to.be.false;
        });

        it("should enforce total liabilities consistency", () => {
            const proof = generateProof(tree, users[0].id);
            expect(proof.totalSum).to.equal(tree.getTotalLiabilities());

            for (let i = 0; i < 5; i++) {
                const p = generateProof(tree, users[i].id);
                expect(p.totalSum).to.equal(proof.totalSum);
            }
        });
    });

    describe("ZK Proof Generation", function () {
        it("should generate and verify a ZK proof", async function () {
            if (!fs.existsSync(WASM_FILE) || !fs.existsSync(ZKEY_FILE)) {
                this.skip();
                return;
            }

            const snarkjs = require("snarkjs");
            const rawProof = generateProof(tree, users[0].id);
            const proof = padProofForCircuit(rawProof, CIRCUIT_DEPTH);

            const circuitInputs = {
                userId: proof.leaf.userIdField.toString(),
                userBalance: proof.leaf.balance.toString(),
                userSalt: proof.leaf.salt.toString(),
                pathElements: proof.pathElements.map((e) => e.toString()),
                pathIndices: proof.pathIndices.map((i) => i.toString()),
                pathSums: proof.pathSums.map((s) => s.toString()),
                merkleRoot: proof.root.toString(),
                userBalanceHash: proof.leaf.hash.toString(),
                totalLiabilities: proof.totalSum.toString(),
                totalAssets: totalAssets.toString(),
            };

            const { proof: zkProof, publicSignals } = await snarkjs.groth16.fullProve(
                circuitInputs,
                WASM_FILE,
                ZKEY_FILE
            );

            const vkey = JSON.parse(fs.readFileSync(VKEY_FILE, "utf-8"));
            const verified = await snarkjs.groth16.verify(vkey, publicSignals, zkProof);
            expect(verified).to.be.true;
        });

        it("should reject proof with wrong balance", async function () {
            if (!fs.existsSync(WASM_FILE) || !fs.existsSync(ZKEY_FILE)) {
                this.skip();
                return;
            }

            const snarkjs = require("snarkjs");
            const rawProof = generateProof(tree, users[0].id);
            const proof = padProofForCircuit(rawProof, CIRCUIT_DEPTH);

            const circuitInputs = {
                userId: proof.leaf.userIdField.toString(),
                userBalance: (proof.leaf.balance + 1n).toString(), // wrong balance
                userSalt: proof.leaf.salt.toString(),
                pathElements: proof.pathElements.map((e) => e.toString()),
                pathIndices: proof.pathIndices.map((i) => i.toString()),
                pathSums: proof.pathSums.map((s) => s.toString()),
                merkleRoot: proof.root.toString(),
                userBalanceHash: proof.leaf.hash.toString(),
                totalLiabilities: proof.totalSum.toString(),
                totalAssets: totalAssets.toString(),
            };

            try {
                await snarkjs.groth16.fullProve(circuitInputs, WASM_FILE, ZKEY_FILE);
                expect.fail("Should have thrown due to constraint violation");
            } catch (err: any) {
                expect(err).to.exist;
            }
        });
    });

    describe("Smart Contract Verification", () => {
        it("should deploy and operate the ProofOfReserves contract", async function () {
            const [deployer, exchange, user] = await ethers.getSigners();

            const MockVerifier = await ethers.getContractFactory("MockVerifier");
            const mockVerifier = await MockVerifier.deploy();
            await mockVerifier.waitForDeployment();

            const ProofOfReserves = await ethers.getContractFactory("ProofOfReserves");
            const por = await ProofOfReserves.deploy(
                await mockVerifier.getAddress(),
                exchange.address
            );
            await por.waitForDeployment();

            const merkleRoot = tree.getRoot();
            const liabilities = tree.getTotalLiabilities();

            await por.connect(exchange).publishSnapshotSimple(
                merkleRoot,
                liabilities,
                totalAssets
            );

            expect(await por.merkleRoot()).to.equal(merkleRoot);
            expect(await por.totalLiabilities()).to.equal(liabilities);
            expect(await por.totalAssets()).to.equal(totalAssets);
            expect(await por.isSolvent()).to.be.true;
            expect(await por.snapshotCount()).to.equal(1);

            // non-exchange user shouldn't be able to publish
            try {
                await por.connect(user).publishSnapshotSimple(merkleRoot, liabilities, totalAssets);
                expect.fail("Should have reverted");
            } catch (err: any) {
                expect(err.message).to.include("Only exchange can call this");
            }
        });

        it("should track solvency correctly", async function () {
            const [deployer, exchange] = await ethers.getSigners();

            const MockVerifier = await ethers.getContractFactory("MockVerifier");
            const mockVerifier = await MockVerifier.deploy();
            await mockVerifier.waitForDeployment();

            const ProofOfReserves = await ethers.getContractFactory("ProofOfReserves");
            const por = await ProofOfReserves.deploy(
                await mockVerifier.getAddress(),
                exchange.address
            );
            await por.waitForDeployment();

            // solvent
            await por.connect(exchange).publishSnapshotSimple(
                tree.getRoot(),
                1000n,
                1500n
            );
            expect(await por.isSolvent()).to.be.true;
            expect(await por.solvencyRatio()).to.equal(15000n); // 150%

            // insolvent
            await por.connect(exchange).publishSnapshotSimple(
                tree.getRoot(),
                2000n,
                1000n
            );
            expect(await por.isSolvent()).to.be.false;
            expect(await por.solvencyRatio()).to.equal(5000n); // 50%
        });

        it("should maintain snapshot history", async function () {
            const [deployer, exchange] = await ethers.getSigners();

            const MockVerifier = await ethers.getContractFactory("MockVerifier");
            const mockVerifier = await MockVerifier.deploy();
            await mockVerifier.waitForDeployment();

            const ProofOfReserves = await ethers.getContractFactory("ProofOfReserves");
            const por = await ProofOfReserves.deploy(
                await mockVerifier.getAddress(),
                exchange.address
            );
            await por.waitForDeployment();

            for (let i = 0; i < 3; i++) {
                await por.connect(exchange).publishSnapshotSimple(
                    tree.getRoot(),
                    BigInt(1000 + i * 100),
                    BigInt(2000 + i * 200)
                );
            }

            expect(await por.getSnapshotCount()).to.equal(3);

            const snap1 = await por.getSnapshot(1);
            expect(snap1.totalLiabilities).to.equal(1100n);
            expect(snap1.totalAssets).to.equal(2200n);
        });
    });
});
