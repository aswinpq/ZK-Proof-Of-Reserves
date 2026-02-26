// Poseidon hash wrapper — matches the circom circuit's hash function
import { poseidon2, poseidon3 } from "poseidon-lite";

export function poseidonHash2(a: bigint, b: bigint): bigint {
    return poseidon2([a, b]);
}

// Used for leaf hashing: Poseidon(userId, balance, salt)
// and internal nodes: Poseidon(leftHash, rightHash, sum)
export function poseidonHash3(a: bigint, b: bigint, c: bigint): bigint {
    return poseidon3([a, b, c]);
}

// Convert a string (like userId) to a field element.
// Short strings (<= 31 bytes) are packed directly; longer ones are
// chunked and hashed pairwise with Poseidon.
export function stringToField(s: string): bigint {
    const buf = Buffer.from(s, "utf-8");
    if (buf.length <= 31) {
        let result = 0n;
        for (let i = 0; i < buf.length; i++) {
            result = (result << 8n) | BigInt(buf[i]);
        }
        return result;
    }
    // For longer strings, split into 31-byte chunks and hash pairwise
    const chunks: bigint[] = [];
    for (let i = 0; i < buf.length; i += 31) {
        const chunk = buf.subarray(i, Math.min(i + 31, buf.length));
        let val = 0n;
        for (let j = 0; j < chunk.length; j++) {
            val = (val << 8n) | BigInt(chunk[j]);
        }
        chunks.push(val);
    }
    while (chunks.length > 1) {
        const newChunks: bigint[] = [];
        for (let i = 0; i < chunks.length; i += 2) {
            if (i + 1 < chunks.length) {
                newChunks.push(poseidonHash2(chunks[i], chunks[i + 1]));
            } else {
                newChunks.push(chunks[i]);
            }
        }
        chunks.length = 0;
        chunks.push(...newChunks);
    }
    return chunks[0];
}

// Generate a random salt (31 bytes → fits in a BN254 field element)
export function generateSalt(): bigint {
    const bytes = new Uint8Array(31);
    const crypto = require("crypto");
    const buf = crypto.randomBytes(31);
    for (let i = 0; i < 31; i++) {
        bytes[i] = buf[i];
    }
    let result = 0n;
    for (let i = 0; i < 31; i++) {
        result = (result << 8n) | BigInt(bytes[i]);
    }
    return result;
}
