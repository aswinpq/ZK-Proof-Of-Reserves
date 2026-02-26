import { expect } from "chai";
import {
    MerkleSumTree,
    buildMerkleSumTree,
    generateProof,
    verifyProof,
    UserEntry,
} from "../lib/merkle-sum-tree";
import { poseidonHash3, stringToField } from "../lib/poseidon";

describe("Merkle Sum Tree", function () {
    this.timeout(30000);

    const testUsers: UserEntry[] = [
        { id: "alice", balance: 1000n },
        { id: "bob", balance: 2000n },
        { id: "charlie", balance: 3000n },
        { id: "dave", balance: 4000n },
    ];

    describe("Tree Construction", () => {
        it("should build a tree from users", () => {
            const tree = buildMerkleSumTree(testUsers);
            expect(tree.getRoot()).to.not.equal(0n);
            expect(tree.getTotalLiabilities()).to.equal(10000n);
            expect(tree.depth).to.equal(2); // 4 users = 2^2
        });

        it("should pad to next power of 2", () => {
            const threeUsers = testUsers.slice(0, 3);
            const tree = buildMerkleSumTree(threeUsers);
            expect(tree.depth).to.equal(2);
            expect(tree.getTotalLiabilities()).to.equal(6000n);
        });

        it("should handle single user", () => {
            const tree = buildMerkleSumTree([testUsers[0]]);
            expect(tree.getRoot()).to.not.equal(0n);
            expect(tree.getTotalLiabilities()).to.equal(1000n);
        });

        it("should handle zero-balance users", () => {
            const users = [
                { id: "zero_user", balance: 0n },
                { id: "normal_user", balance: 5000n },
            ];
            const tree = buildMerkleSumTree(users);
            expect(tree.getTotalLiabilities()).to.equal(5000n);
        });

        it("should reject negative balances", () => {
            const badUsers = [{ id: "bad", balance: -100n }];
            expect(() => buildMerkleSumTree(badUsers)).to.throw("negative balance");
        });

        it("should reject empty user list", () => {
            expect(() => buildMerkleSumTree([])).to.throw("zero users");
        });
    });

    describe("Proof Generation & Verification", () => {
        let tree: MerkleSumTree;

        beforeEach(() => {
            tree = buildMerkleSumTree(testUsers);
        });

        it("should generate valid proofs for each user", () => {
            for (const user of testUsers) {
                const proof = generateProof(tree, user.id);
                expect(proof.root).to.equal(tree.getRoot());
                expect(proof.totalSum).to.equal(tree.getTotalLiabilities());
                expect(proof.leaf.userId).to.equal(user.id);
                expect(proof.leaf.balance).to.equal(user.balance);
                expect(proof.pathElements.length).to.equal(tree.depth);
                expect(proof.pathIndices.length).to.equal(tree.depth);
                expect(proof.pathSums.length).to.equal(tree.depth);
            }
        });

        it("should verify valid proofs", () => {
            for (const user of testUsers) {
                const proof = generateProof(tree, user.id);
                expect(verifyProof(proof)).to.be.true;
            }
        });

        it("should fail for tampered balance", () => {
            const proof = generateProof(tree, "alice");
            proof.leaf.balance = 9999n;
            expect(verifyProof(proof)).to.be.false;
        });

        it("should fail for tampered root", () => {
            const proof = generateProof(tree, "alice");
            proof.root = 12345n;
            expect(verifyProof(proof)).to.be.false;
        });

        it("should fail for tampered path element", () => {
            const proof = generateProof(tree, "alice");
            proof.pathElements[0] = 99999n;
            expect(verifyProof(proof)).to.be.false;
        });

        it("should throw for unknown user", () => {
            expect(() => generateProof(tree, "unknown_user")).to.throw("not found");
        });
    });

    describe("Leaf Hash Consistency", () => {
        it("should produce consistent leaf hashes", () => {
            const salt = 12345n;
            const salts = new Map<string, bigint>();
            salts.set("alice", salt);

            const tree = buildMerkleSumTree([testUsers[0]], salts);
            const leaf = tree.getLeaf("alice")!;

            const expectedHash = poseidonHash3(stringToField("alice"), 1000n, salt);
            expect(leaf.hash).to.equal(expectedHash);
        });

        it("should use provided salts", () => {
            const salts = new Map<string, bigint>();
            salts.set("alice", 111n);
            salts.set("bob", 222n);

            const tree = buildMerkleSumTree(testUsers.slice(0, 2), salts);
            expect(tree.getLeaf("alice")!.salt).to.equal(111n);
            expect(tree.getLeaf("bob")!.salt).to.equal(222n);
        });
    });

    describe("Large Tree", () => {
        it("should handle 1000 users", function () {
            this.timeout(60000);

            const users: UserEntry[] = [];
            for (let i = 0; i < 1000; i++) {
                users.push({ id: `user_${i}`, balance: BigInt(Math.floor(Math.random() * 10000) + 1) });
            }

            const tree = buildMerkleSumTree(users);
            expect(tree.depth).to.equal(10); // 1024 = 2^10

            // spot check a few random proofs
            for (let i = 0; i < 10; i++) {
                const randomIdx = Math.floor(Math.random() * 1000);
                const proof = generateProof(tree, users[randomIdx].id);
                expect(verifyProof(proof)).to.be.true;
            }
        });
    });
});
