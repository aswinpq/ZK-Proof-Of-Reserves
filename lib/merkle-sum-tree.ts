// Merkle Sum Tree for ZK Proof-of-Reserves
// Leaf = { hash: Poseidon(userId, balance, salt), sum: balance }
// Internal node = { hash: Poseidon(leftHash, rightHash, leftSum + rightSum), sum: leftSum + rightSum }

import { poseidonHash3, stringToField, generateSalt } from "./poseidon";

export interface UserEntry {
    id: string;
    balance: bigint;
}

export interface MerkleLeaf {
    userId: string;
    userIdField: bigint;
    balance: bigint;
    salt: bigint;
    hash: bigint;
    index: number;
}

export interface MerkleNode {
    hash: bigint;
    sum: bigint;
    left?: MerkleNode;
    right?: MerkleNode;
    leaf?: MerkleLeaf;
}

export interface MerkleProof {
    leaf: MerkleLeaf;
    pathElements: bigint[];
    pathIndices: number[];  // 0 = left, 1 = right
    pathSums: bigint[];
    root: bigint;
    totalSum: bigint;
}

export interface MerkleSumTreeData {
    root: MerkleNode;
    leaves: MerkleLeaf[];
    depth: number;
}

export class MerkleSumTree {
    public root: MerkleNode;
    public leaves: MerkleLeaf[];
    public depth: number;
    private leafMap: Map<string, number>; // userId -> leaf index

    constructor(users: UserEntry[], salts?: Map<string, bigint>) {
        if (users.length === 0) {
            throw new Error("Cannot build tree with zero users");
        }

        for (const user of users) {
            if (user.balance < 0n) {
                throw new Error(`User ${user.id} has negative balance: ${user.balance}`);
            }
        }

        this.leafMap = new Map();

        this.leaves = users.map((user, index) => {
            const userIdField = stringToField(user.id);
            const salt = salts?.get(user.id) ?? generateSalt();
            const hash = poseidonHash3(userIdField, user.balance, salt);

            this.leafMap.set(user.id, index);

            return {
                userId: user.id,
                userIdField,
                balance: user.balance,
                salt,
                hash,
                index,
            };
        });

        // Pad to next power of 2 with zero-balance dummy leaves
        const targetSize = nextPowerOf2(this.leaves.length);
        while (this.leaves.length < targetSize) {
            const dummyId = `__dummy_${this.leaves.length}`;
            const dummyIdField = stringToField(dummyId);
            const dummySalt = 0n;
            const dummyHash = poseidonHash3(dummyIdField, 0n, dummySalt);

            this.leaves.push({
                userId: dummyId,
                userIdField: dummyIdField,
                balance: 0n,
                salt: dummySalt,
                hash: dummyHash,
                index: this.leaves.length,
            });
        }

        this.depth = Math.log2(targetSize);
        this.root = this.buildTree(this.leaves);
    }

    private buildTree(leaves: MerkleLeaf[]): MerkleNode {
        let currentLevel: MerkleNode[] = leaves.map((leaf) => ({
            hash: leaf.hash,
            sum: leaf.balance,
            leaf,
        }));

        while (currentLevel.length > 1) {
            const nextLevel: MerkleNode[] = [];

            for (let i = 0; i < currentLevel.length; i += 2) {
                const left = currentLevel[i];
                const right = currentLevel[i + 1];

                const sum = left.sum + right.sum;
                const hash = poseidonHash3(left.hash, right.hash, sum);

                nextLevel.push({
                    hash,
                    sum,
                    left,
                    right,
                });
            }

            currentLevel = nextLevel;
        }

        return currentLevel[0];
    }

    generateProof(userId: string): MerkleProof {
        const leafIndex = this.leafMap.get(userId);
        if (leafIndex === undefined) {
            throw new Error(`User ${userId} not found in tree`);
        }

        const leaf = this.leaves[leafIndex];
        const pathElements: bigint[] = [];
        const pathIndices: number[] = [];
        const pathSums: bigint[] = [];

        let currentIndex = leafIndex;

        // Rebuild level arrays so we can grab siblings at each depth
        let currentLevel: MerkleNode[] = this.leaves.map((l) => ({
            hash: l.hash,
            sum: l.balance,
            leaf: l,
        }));

        for (let level = 0; level < this.depth; level++) {
            const siblingIndex = currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
            const isRight = currentIndex % 2 === 1;

            pathElements.push(currentLevel[siblingIndex].hash);
            pathIndices.push(isRight ? 1 : 0);
            pathSums.push(currentLevel[siblingIndex].sum);

            const nextLevel: MerkleNode[] = [];
            for (let i = 0; i < currentLevel.length; i += 2) {
                const left = currentLevel[i];
                const right = currentLevel[i + 1];
                const sum = left.sum + right.sum;
                const hash = poseidonHash3(left.hash, right.hash, sum);
                nextLevel.push({ hash, sum, left, right });
            }

            currentLevel = nextLevel;
            currentIndex = Math.floor(currentIndex / 2);
        }

        return {
            leaf: { ...leaf },
            pathElements,
            pathIndices,
            pathSums,
            root: this.root.hash,
            totalSum: this.root.sum,
        };
    }

    static verifyProof(proof: MerkleProof): boolean {
        const { leaf, pathElements, pathIndices, pathSums, root, totalSum } = proof;

        const computedLeafHash = poseidonHash3(leaf.userIdField, leaf.balance, leaf.salt);
        if (computedLeafHash !== leaf.hash) {
            return false;
        }

        let currentHash = computedLeafHash;
        let currentSum = leaf.balance;

        for (let i = 0; i < pathElements.length; i++) {
            const siblingHash = pathElements[i];
            const siblingSum = pathSums[i];
            const newSum = currentSum + siblingSum;

            let hash: bigint;
            if (pathIndices[i] === 0) {
                hash = poseidonHash3(currentHash, siblingHash, newSum);
            } else {
                hash = poseidonHash3(siblingHash, currentHash, newSum);
            }

            currentHash = hash;
            currentSum = newSum;
        }

        return currentHash === root && currentSum === totalSum;
    }

    getRoot(): bigint {
        return this.root.hash;
    }

    getTotalLiabilities(): bigint {
        return this.root.sum;
    }

    getLeaf(userId: string): MerkleLeaf | undefined {
        const index = this.leafMap.get(userId);
        if (index === undefined) return undefined;
        return this.leaves[index];
    }

    export(): MerkleSumTreeData {
        return {
            root: this.root,
            leaves: this.leaves,
            depth: this.depth,
        };
    }
}

export function buildMerkleSumTree(
    users: UserEntry[],
    salts?: Map<string, bigint>
): MerkleSumTree {
    return new MerkleSumTree(users, salts);
}

export function generateProof(tree: MerkleSumTree, userId: string): MerkleProof {
    return tree.generateProof(userId);
}

export function verifyProof(proof: MerkleProof): boolean {
    return MerkleSumTree.verifyProof(proof);
}

// Pad a proof to match the circuit's fixed DEPTH parameter. When the actual tree
// is shallower than the circuit expects, we extend with dummy levels (sibling hash=0,
// sum=0, current node on the left). This produces a new extended root that the
// circuit will verify against.
export function padProofForCircuit(proof: MerkleProof, circuitDepth: number): MerkleProof {
    const treeDepth = proof.pathElements.length;
    if (treeDepth > circuitDepth) {
        throw new Error(`Tree depth ${treeDepth} exceeds circuit depth ${circuitDepth}`);
    }
    if (treeDepth === circuitDepth) {
        return proof;
    }

    const paddedPathElements = [...proof.pathElements];
    const paddedPathIndices = [...proof.pathIndices];
    const paddedPathSums = [...proof.pathSums];

    let currentHash = proof.root;
    let currentSum = proof.totalSum;

    for (let i = treeDepth; i < circuitDepth; i++) {
        paddedPathElements.push(0n);
        paddedPathIndices.push(0);
        paddedPathSums.push(0n);

        currentHash = poseidonHash3(currentHash, 0n, currentSum);
        // sum stays the same since sibling sum = 0
    }

    return {
        leaf: proof.leaf,
        pathElements: paddedPathElements,
        pathIndices: paddedPathIndices,
        pathSums: paddedPathSums,
        root: currentHash,
        totalSum: currentSum,
    };
}

function nextPowerOf2(n: number): number {
    let p = 1;
    while (p < n) p *= 2;
    return p;
}
