// Trusted setup for the Proof of Reserves circuit.
// Downloads Powers of Tau, generates the zkey, exports verification key + Solidity verifier.
import * as snarkjs from "snarkjs";
import * as fs from "fs";
import * as path from "path";
import * as https from "https";
import * as http from "http";

const BUILD_DIR = path.join(__dirname, "..", "build");
const CONTRACTS_DIR = path.join(__dirname, "..", "contracts");
const CIRCUIT_NAME = "proof_of_reserves";

const PTAU_URL =
    "https://storage.googleapis.com/zkevm/ptau/powersOfTau28_hez_final_14.ptau";
const PTAU_FILE = path.join(BUILD_DIR, "powersOfTau28_hez_final_14.ptau");

const R1CS_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}.r1cs`);
const WASM_DIR = path.join(BUILD_DIR, `${CIRCUIT_NAME}_js`);
const ZKEY_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}.zkey`);
const ZKEY_FINAL_FILE = path.join(BUILD_DIR, `${CIRCUIT_NAME}_final.zkey`);
const VKEY_FILE = path.join(BUILD_DIR, "verification_key.json");
const VERIFIER_SOL = path.join(CONTRACTS_DIR, "Groth16Verifier.sol");

async function downloadFile(url: string, dest: string): Promise<void> {
    return new Promise((resolve, reject) => {
        console.log(`Downloading ${url}...`);
        const file = fs.createWriteStream(dest);

        const makeRequest = (currentUrl: string) => {
            const client = currentUrl.startsWith("https") ? https : http;
            client
                .get(currentUrl, (response) => {
                    // follow redirects
                    if (
                        response.statusCode &&
                        response.statusCode >= 300 &&
                        response.statusCode < 400 &&
                        response.headers.location
                    ) {
                        makeRequest(response.headers.location);
                        return;
                    }

                    if (response.statusCode !== 200) {
                        reject(new Error(`Download failed with status ${response.statusCode}`));
                        return;
                    }

                    const totalBytes = parseInt(
                        response.headers["content-length"] || "0",
                        10
                    );
                    let downloadedBytes = 0;

                    response.on("data", (chunk: Buffer) => {
                        downloadedBytes += chunk.length;
                        if (totalBytes > 0) {
                            const pct = ((downloadedBytes / totalBytes) * 100).toFixed(1);
                            process.stdout.write(`\r  Progress: ${pct}% (${(downloadedBytes / 1024 / 1024).toFixed(1)} MB)`);
                        }
                    });

                    response.pipe(file);
                    file.on("finish", () => {
                        file.close();
                        console.log("\n  Download complete.");
                        resolve();
                    });
                })
                .on("error", (err) => {
                    fs.unlinkSync(dest);
                    reject(err);
                });
        };

        makeRequest(url);
    });
}

async function main() {
    console.log("=== ZK Proof-of-Reserves: Trusted Setup ===\n");

    if (!fs.existsSync(BUILD_DIR)) fs.mkdirSync(BUILD_DIR, { recursive: true });
    if (!fs.existsSync(CONTRACTS_DIR))
        fs.mkdirSync(CONTRACTS_DIR, { recursive: true });

    if (!fs.existsSync(R1CS_FILE)) {
        console.error(
            `❌ R1CS file not found at ${R1CS_FILE}. Compile the circuit first:\n` +
            `   .\\build\\circom.exe circuits\\proof_of_reserves.circom --r1cs --wasm --sym -o build -l node_modules`
        );
        process.exit(1);
    }

    // Download Powers of Tau (hermez 14, supports up to 2^14 constraints)
    if (!fs.existsSync(PTAU_FILE)) {
        console.log("Downloading Powers of Tau ceremony file...");
        await downloadFile(PTAU_URL, PTAU_FILE);
    } else {
        console.log("Powers of Tau file already exists, skipping download.");
    }

    // Generate zkey
    console.log("\nGenerating zkey (circuit-specific setup)...");
    await snarkjs.zKey.newZKey(R1CS_FILE, PTAU_FILE, ZKEY_FILE);
    console.log("  zkey generated.");

    // Contribute entropy
    console.log("\nContributing to ceremony...");
    await snarkjs.zKey.contribute(
        ZKEY_FILE,
        ZKEY_FINAL_FILE,
        "Proof of Reserves Contributor",
        "random-entropy-string-" + Date.now()
    );
    console.log("  Contribution complete.");

    // Export verification key
    console.log("\nExporting verification key...");
    const vkey = await snarkjs.zKey.exportVerificationKey(ZKEY_FINAL_FILE);
    fs.writeFileSync(VKEY_FILE, JSON.stringify(vkey, null, 2));
    console.log(`  Verification key saved to ${VKEY_FILE}`);

    // Export Solidity verifier contract
    console.log("\nExporting Solidity verifier...");
    const solidityVerifier = await snarkjs.zKey.exportSolidityVerifier(
        ZKEY_FINAL_FILE,
        {
            groth16: fs.readFileSync(
                path.join(
                    __dirname,
                    "..",
                    "node_modules",
                    "snarkjs",
                    "templates",
                    "verifier_groth16.sol.ejs"
                ),
                "utf-8"
            ),
        }
    );
    fs.writeFileSync(VERIFIER_SOL, solidityVerifier);
    console.log(`  Solidity verifier saved to ${VERIFIER_SOL}`);

    console.log("\n=== Trusted Setup Complete ===");
    console.log(`  R1CS:           ${R1CS_FILE}`);
    console.log(`  WASM:           ${WASM_DIR}`);
    console.log(`  zkey (final):   ${ZKEY_FINAL_FILE}`);
    console.log(`  Verification:   ${VKEY_FILE}`);
    console.log(`  Solidity:       ${VERIFIER_SOL}`);
}

main().catch((err) => {
    console.error("Setup failed:", err);
    process.exit(1);
});
